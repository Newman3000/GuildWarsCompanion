// Guild Wars Companion standalone host: shows the app (index.html next to this exe) in a WebView2 window.
// Compiled by installer\build.ps1 with the .NET Framework csc (C# 5), x64.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Guild Wars Companion")]
[assembly: AssemblyProduct("Guild Wars Companion")]
[assembly: AssemblyVersion("1.2.1.0")]
[assembly: AssemblyFileVersion("1.2.1.0")]

static class Program
{
    public const string Title = "Guild Wars Companion";
    public const string Host = "app.gwcompanion";   // virtual https host: a stable origin keeps storage between runs

    public static string AppDir { get { return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location); } }
    public static string DataDir
    {
        get
        {
            string d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GuildWarsCompanion");
            Directory.CreateDirectory(d);
            return d;
        }
    }

    [DllImport("user32.dll")] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

    [STAThread]
    static void Main()
    {
        bool created;
        using (Mutex m = new Mutex(true, "GuildWarsCompanion.SingleInstance", out created))
        {
            if (!created)
            {
                // already running: bring that window forward instead of opening a second one
                IntPtr h = FindWindow(null, Title);
                if (h != IntPtr.Zero) { if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); }
                return;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += delegate (object s, ThreadExceptionEventArgs a) { Log(a.Exception); };
            AppDomain.CurrentDomain.UnhandledException += delegate (object s, UnhandledExceptionEventArgs a) { Exception x = a.ExceptionObject as Exception; if (x != null) Log(x); };

            string version = null;
            try { version = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch (Exception) { }
            if (string.IsNullOrEmpty(version))
            {
                DialogResult r = MessageBox.Show(
                    "Guild Wars Companion needs the Microsoft Edge WebView2 Runtime, which is part of Windows 11 but missing on this PC.\n\n" +
                    "Yes: open Microsoft's download page for it.\nNo: open the app in your web browser instead.",
                    Title, MessageBoxButtons.YesNoCancel, MessageBoxIcon.Warning);
                if (r == DialogResult.Yes) Open("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
                else if (r == DialogResult.No) Open(Path.Combine(AppDir, "index.html"));
                return;
            }
            Application.Run(new MainForm());
        }
    }

    // unexpected errors go to %LocalAppData%\GuildWarsCompanion\error.log instead of a crash dialog
    public static void Log(Exception ex)
    {
        try
        {
            string f = Path.Combine(DataDir, "error.log");
            if (File.Exists(f) && new FileInfo(f).Length > 512 * 1024) File.Delete(f);
            File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + ex + Environment.NewLine + Environment.NewLine);
        }
        catch (Exception) { }
    }

    public static void Open(string target)
    {
        try { Process.Start(new ProcessStartInfo(target) { UseShellExecute = true }); } catch (Exception) { }
    }
}

class MainForm : Form
{
    CoreWebView2Controller ctl;
    CoreWebView2 core;
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
    string WindowFile { get { return Path.Combine(Program.DataDir, "window.txt"); } }
    string SettingsFile { get { return Path.Combine(Program.DataDir, "templates-folder.txt"); } }

    public MainForm()
    {
        Text = Program.Title;
        try { Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location); } catch (Exception) { }
        BackColor = Color.FromArgb(19, 16, 12);
        MinimumSize = new Size(760, 520);
        StartPosition = FormStartPosition.Manual;
        RestoreWindow();
        Load += OnLoad;
        FormClosing += delegate { SaveWindow(); Safe(delegate { if (ctl != null) ctl.Close(); }); };
        Resize += delegate { SyncWebView(); };
        Move += delegate { Safe(delegate { if (ctl != null) ctl.NotifyParentWindowPositionChanged(); }); };
        // Windows activates a minimised window before restoring it, so focus is handed over only once it is
        // visible again; MoveFocus can also fail on some WebView2 runtime versions, which must not crash the app
        Activated += delegate { BeginInvoke((Action)FocusWebView); };
    }

    static void Safe(Action a)
    {
        try { a(); } catch (Exception ex) { Program.Log(ex); }
    }

    void SyncWebView()
    {
        Safe(delegate
        {
            if (ctl == null) return;
            bool show = WindowState != FormWindowState.Minimized;
            if (ctl.IsVisible != show) ctl.IsVisible = show;
            if (show) ctl.Bounds = ClientRectangle;
        });
    }

    bool focusBroken;
    void FocusWebView()
    {
        if (ctl == null || focusBroken || WindowState == FormWindowState.Minimized) return;
        SyncWebView();
        try { ctl.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); }
        catch (Exception ex) { focusBroken = true; Program.Log(ex); }   // clicking the page still focuses it
    }

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    // dark title bar in the app's header colour (Windows 11; older Windows ignores this)
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        try
        {
            int on = 1; DwmSetWindowAttribute(Handle, 20, ref on, 4);                 // DWMWA_USE_IMMERSIVE_DARK_MODE
            int caption = 0x0010161A;                                                 // COLORREF 0x00BBGGRR for #1a1610
            DwmSetWindowAttribute(Handle, 35, ref caption, 4);                        // DWMWA_CAPTION_COLOR
            int text = (0x92 << 16) | (0xD8 << 8) | 0xF6;                             // #f6d892 gold title text
            DwmSetWindowAttribute(Handle, 36, ref text, 4);                           // DWMWA_TEXT_COLOR
        }
        catch (Exception) { }
    }

    async void OnLoad(object sender, EventArgs e)
    {
        try
        {
            CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.DataDir, "WebView2"));
            ctl = await env.CreateCoreWebView2ControllerAsync(Handle);
            ctl.Bounds = ClientRectangle;
            core = ctl.CoreWebView2;
            core.Settings.AreDevToolsEnabled = Environment.GetEnvironmentVariable("GWC_DEVTOOLS") == "1";
            core.Settings.IsStatusBarEnabled = false;
            core.SetVirtualHostNameToFolderMapping(Program.Host, Program.AppDir, CoreWebView2HostResourceAccessKind.Allow);
            core.NewWindowRequested += delegate (object s, CoreWebView2NewWindowRequestedEventArgs a) { a.Handled = true; Program.Open(a.Uri); };
            core.NavigationStarting += delegate (object s, CoreWebView2NavigationStartingEventArgs a)
            {
                Uri u;
                if (Uri.TryCreate(a.Uri, UriKind.Absolute, out u) && (u.Scheme == "http" || u.Scheme == "https") && u.Host != Program.Host)
                { a.Cancel = true; Program.Open(a.Uri); }   // external links go to the normal browser
            };
            core.DocumentTitleChanged += delegate { Text = Program.Title; };
            core.WebMessageReceived += OnMessage;
            core.Navigate("https://" + Program.Host + "/index.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show("The app window could not start:\n\n" + ex.Message, Program.Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    // ---------- messages from the page: {id, cmd, args} -> {id, ok, result | error, cancel} ----------
    void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        object id = null;
        Dictionary<string, object> reply = new Dictionary<string, object>();
        try
        {
            Dictionary<string, object> msg = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
            id = msg.ContainsKey("id") ? msg["id"] : null;
            Dictionary<string, object> args = msg.ContainsKey("args") ? msg["args"] as Dictionary<string, object> : null;
            if (args == null) args = new Dictionary<string, object>();
            reply["result"] = Run((string)msg["cmd"], args);
            reply["ok"] = true;
        }
        catch (OperationCanceledException) { reply["ok"] = false; reply["cancel"] = true; reply["error"] = "Cancelled"; }
        catch (Exception ex) { reply["ok"] = false; reply["error"] = ex.Message; }
        reply["id"] = id;
        core.PostWebMessageAsJson(json.Serialize(reply));
    }

    object Run(string cmd, Dictionary<string, object> args)
    {
        switch (cmd)
        {
            case "getDir": return DirInfo(CurrentDir(true));
            case "pickDir": return DirInfo(PickDir());
            case "readAll": return ReadAll();
            case "readFiles":
                {
                    List<object> res = new List<object>();
                    foreach (object r in (IEnumerable)args["rels"])
                    {
                        string p = Resolve((string)r);
                        res.Add(File.Exists(p) ? File.ReadAllText(p) : null);
                    }
                    return res;
                }
            case "writeFiles":
                {
                    int n = 0;
                    foreach (object o in (IEnumerable)args["files"])
                    {
                        Dictionary<string, object> f = (Dictionary<string, object>)o;
                        string p = Resolve((string)f["rel"]);
                        Directory.CreateDirectory(Path.GetDirectoryName(p));
                        File.WriteAllText(p, (string)f["text"], new UTF8Encoding(false));
                        n++;
                    }
                    return n;
                }
        }
        throw new InvalidOperationException("Unknown command " + cmd);
    }

    static string DefaultDir
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Guild Wars", "Templates", "Skills"); }
    }

    string CurrentDir(bool autodetect)
    {
        try
        {
            string saved = File.Exists(SettingsFile) ? File.ReadAllText(SettingsFile).Trim() : "";
            if (saved.Length > 0 && Directory.Exists(saved)) return saved;
        }
        catch (Exception) { }
        if (autodetect && Directory.Exists(DefaultDir)) { File.WriteAllText(SettingsFile, DefaultDir); return DefaultDir; }
        return null;
    }

    static object DirInfo(string dir)
    {
        if (dir == null) return null;
        Dictionary<string, object> d = new Dictionary<string, object>();
        d["path"] = dir; d["name"] = Path.GetFileName(dir.TrimEnd('\\'));
        return d;
    }

    string PickDir()
    {
        using (FolderBrowserDialog dlg = new FolderBrowserDialog())
        {
            dlg.Description = "Choose your Guild Wars skill templates folder (Documents\\Guild Wars\\Templates\\Skills)";
            string start = CurrentDir(false);
            if (start == null)
            {
                string gw = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Guild Wars");
                start = Directory.Exists(gw) ? gw : Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            }
            dlg.SelectedPath = start;
            if (dlg.ShowDialog(this) != DialogResult.OK) throw new OperationCanceledException();
            string d = dlg.SelectedPath;
            // accept the Guild Wars or Templates folder and step down to Skills
            if (string.Equals(Path.GetFileName(d), "Guild Wars", StringComparison.OrdinalIgnoreCase) && Directory.Exists(Path.Combine(d, "Templates"))) d = Path.Combine(d, "Templates");
            if (string.Equals(Path.GetFileName(d), "Templates", StringComparison.OrdinalIgnoreCase) && Directory.Exists(Path.Combine(d, "Skills"))) d = Path.Combine(d, "Skills");
            File.WriteAllText(SettingsFile, d);
            return d;
        }
    }

    string Root()
    {
        string d = CurrentDir(true);
        if (d == null) throw new InvalidOperationException("Choose your Guild Wars templates folder first.");
        return Path.GetFullPath(d).TrimEnd('\\');
    }

    // only .txt files inside the templates folder may be read or written
    string Resolve(string rel)
    {
        string root = Root();
        if (string.IsNullOrEmpty(rel) || rel.IndexOf(':') >= 0 || rel.StartsWith("/") || rel.StartsWith("\\"))
            throw new ArgumentException("Bad template path: " + rel);
        string full = Path.GetFullPath(Path.Combine(root, rel.Replace('/', '\\')));
        if (!full.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase) || !full.EndsWith(".txt", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Bad template path: " + rel);
        return full;
    }

    List<object> ReadAll()
    {
        string root = Root();
        List<object> res = new List<object>();
        foreach (string f in Directory.GetFiles(root, "*.txt", SearchOption.AllDirectories))
        {
            Dictionary<string, object> d = new Dictionary<string, object>();
            d["rel"] = f.Substring(root.Length + 1).Replace('\\', '/');
            d["text"] = File.ReadAllText(f);
            res.Add(d);
        }
        return res;
    }

    // ---------- window position ----------
    void RestoreWindow()
    {
        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(1440, wa.Width - 40), Math.Min(920, wa.Height - 40));
        Location = new Point(wa.Left + (wa.Width - Width) / 2, wa.Top + (wa.Height - Height) / 2);
        try
        {
            if (!File.Exists(WindowFile)) return;
            string[] p = File.ReadAllText(WindowFile).Split(',');
            Rectangle r = new Rectangle(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]));
            bool visible = false;
            foreach (Screen s in Screen.AllScreens) if (s.WorkingArea.IntersectsWith(r)) visible = true;
            if (visible && r.Width >= MinimumSize.Width && r.Height >= MinimumSize.Height) { Location = r.Location; Size = r.Size; }
            if (p.Length > 4 && p[4] == "1") WindowState = FormWindowState.Maximized;
        }
        catch (Exception) { }
    }

    void SaveWindow()
    {
        try
        {
            Rectangle r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            File.WriteAllText(WindowFile, string.Join(",", r.X, r.Y, r.Width, r.Height, WindowState == FormWindowState.Maximized ? 1 : 0));
        }
        catch (Exception) { }
    }
}
