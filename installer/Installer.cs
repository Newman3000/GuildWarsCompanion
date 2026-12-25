// Guild Wars Companion setup. Compiled by build.ps1 with the .NET Framework csc (C# 5).
// Usage:  Setup.exe                 -> setup window
//         Setup.exe /S [/D=path]    -> silent install
//         Uninstall.exe /uninstall [/S]
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Guild Wars Companion Setup")]
[assembly: AssemblyProduct("Guild Wars Companion")]
[assembly: AssemblyVersion("1.2.1.0")]
[assembly: AssemblyFileVersion("1.2.1.0")]

static class Setup
{
    public const string AppName = "Guild Wars Companion";
    public const string Version = "1.2.1";
    const string RegKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\GuildWarsCompanion";
    static int parentPid;
    static bool purge;

    public static string DefaultDir
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "GuildWarsCompanion"); }
    }
    static string StartMenuLink
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName + ".lnk"); }
    }
    static string DesktopLink
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk"); }
    }

    [STAThread]
    static int Main(string[] args)
    {
        bool silent = false, uninstall = false, uninstall2 = false;
        string dir = null;
        foreach (string a in args)
        {
            string l = a.ToLowerInvariant();
            if (l == "/s") silent = true;
            else if (l == "/uninstall") uninstall = true;
            else if (l == "/uninstall2") uninstall2 = true;
            else if (l.StartsWith("/d=")) dir = a.Substring(3).Trim('"');
            else if (l == "/purge") purge = true;
            else if (l.StartsWith("/pid=")) int.TryParse(l.Substring(5), out parentPid);
        }
        try
        {
            if (uninstall || uninstall2) return RunUninstall(silent, uninstall2, dir);
            if (silent)
            {
                Install(dir ?? DefaultDir, true, null);
                return 0;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
            return 0;
        }
        catch (Exception ex)
        {
            if (!silent) MessageBox.Show(ex.Message, AppName + " setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            else Console.Error.WriteLine(ex);
            return 1;
        }
    }

    // ---------- install ----------
    public static string Install(string dir, bool desktop, Action<int, string> progress)
    {
        if (progress == null) progress = delegate { };
        dir = Path.GetFullPath(dir);
        progress(5, "Preparing folder…");
        CloseRunningApp(dir);
        if (Directory.Exists(dir))
        {
            // remove previous app files so deleted files don't linger; browser-saved builds are not stored here
            foreach (string sub in new[] { "data", "img", "tools" })
            {
                string p = Path.Combine(dir, sub);
                if (Directory.Exists(p)) Directory.Delete(p, true);
            }
        }
        Directory.CreateDirectory(dir);

        progress(10, "Copying files…");
        Assembly asm = Assembly.GetExecutingAssembly();
        using (Stream s = asm.GetManifestResourceStream("app.zip"))
        using (ZipArchive zip = new ZipArchive(s, ZipArchiveMode.Read))
        {
            int n = zip.Entries.Count, i = 0;
            foreach (ZipArchiveEntry e in zip.Entries)
            {
                i++;
                string rel = e.FullName.Replace('\\', '/');
                string target = Path.GetFullPath(Path.Combine(dir, rel));
                if (!target.StartsWith(dir, StringComparison.OrdinalIgnoreCase)) continue;
                if (rel.EndsWith("/")) { Directory.CreateDirectory(target); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                e.ExtractToFile(target, true);
                if (i % 40 == 0) progress(10 + 75 * i / n, "Copying files… " + i + " of " + n);
            }
        }

        progress(88, "Creating shortcuts…");
        string icon = Path.Combine(dir, "app.ico");
        using (Stream s = asm.GetManifestResourceStream("app.ico"))
        using (FileStream f = File.Create(icon)) s.CopyTo(f);
        string self = asm.Location, uninst = Path.Combine(dir, "Uninstall.exe");
        if (!string.Equals(self, uninst, StringComparison.OrdinalIgnoreCase)) File.Copy(self, uninst, true);

        string index = Path.Combine(dir, "index.html");
        CreateShortcut(StartMenuLink, index, icon, dir);
        if (desktop) CreateShortcut(DesktopLink, index, icon, dir);
        else if (File.Exists(DesktopLink)) File.Delete(DesktopLink);

        progress(95, "Registering uninstaller…");
        long kb = DirSize(new DirectoryInfo(dir)) / 1024;
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RegKey))
        {
            k.SetValue("DisplayName", AppName);
            k.SetValue("DisplayVersion", Version);
            k.SetValue("Publisher", "Guild Wars Companion");
            k.SetValue("InstallLocation", dir);
            k.SetValue("DisplayIcon", icon);
            k.SetValue("UninstallString", "\"" + uninst + "\" /uninstall");
            k.SetValue("QuietUninstallString", "\"" + uninst + "\" /uninstall /S");
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            k.SetValue("EstimatedSize", (int)kb, RegistryValueKind.DWord);
        }
        progress(100, "Done.");
        return dir;
    }

    // the app exe is locked while it runs, so close it before updating or removing files
    static void CloseRunningApp(string dir)
    {
        foreach (Process p in Process.GetProcessesByName("GuildWarsCompanion"))
        {
            try
            {
                string exe = p.MainModule.FileName;
                if (!exe.StartsWith(Path.GetFullPath(dir), StringComparison.OrdinalIgnoreCase)) continue;
                p.CloseMainWindow();
                if (!p.WaitForExit(5000)) { p.Kill(); p.WaitForExit(5000); }
            }
            catch (Exception) { /* not ours or already gone */ }
        }
    }

    public static string UserDataDir
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GuildWarsCompanion"); }
    }

    static long DirSize(DirectoryInfo d)
    {
        long t = 0;
        foreach (FileInfo f in d.GetFiles("*", SearchOption.AllDirectories)) t += f.Length;
        return t;
    }

    // Prefer an app-style browser window (Edge, then Chrome); fall back to the default browser.
    static string FindBrowser()
    {
        foreach (string exe in new[] { "msedge.exe", "chrome.exe" })
        {
            foreach (RegistryKey root in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                using (RegistryKey k = root.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\" + exe))
                {
                    string p = k == null ? null : k.GetValue(null) as string;
                    if (!string.IsNullOrEmpty(p) && File.Exists(p.Trim('"'))) return p.Trim('"');
                }
            }
        }
        string[] guesses = {
            @"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe",
            @"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe",
            @"%ProgramFiles%\Google\Chrome\Application\chrome.exe",
            @"%LocalAppData%\Google\Chrome\Application\chrome.exe" };
        foreach (string g in guesses)
        {
            string p = Environment.ExpandEnvironmentVariables(g);
            if (File.Exists(p)) return p;
        }
        return null;
    }

    public static void GetLaunch(string index, out string target, out string arguments)
    {
        string host = Path.Combine(Path.GetDirectoryName(index), "GuildWarsCompanion.exe");
        if (File.Exists(host) && Environment.Is64BitOperatingSystem) { target = host; arguments = ""; return; }
        string browser = FindBrowser();
        if (browser != null)
        {
            target = browser;
            arguments = "--app=\"" + new Uri(index).AbsoluteUri + "\" --window-size=1400,900";
        }
        else { target = index; arguments = ""; }
    }

    static void CreateShortcut(string lnk, string index, string icon, string workdir)
    {
        string target, arguments;
        GetLaunch(index, out target, out arguments);
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        dynamic shell = Activator.CreateInstance(t);
        dynamic sc = shell.CreateShortcut(lnk);
        sc.TargetPath = target;
        sc.Arguments = arguments;
        sc.WorkingDirectory = workdir;
        sc.IconLocation = icon + ",0";
        sc.Description = "Guild Wars build editor and elite capture map";
        sc.Save();
    }

    public static void Launch(string dir)
    {
        string target, arguments;
        GetLaunch(Path.Combine(dir, "index.html"), out target, out arguments);
        ProcessStartInfo psi = new ProcessStartInfo(target, arguments);
        psi.UseShellExecute = true;
        Process.Start(psi);
    }

    // ---------- uninstall ----------
    static int RunUninstall(bool silent, bool fromTemp, string dir)
    {
        string self = Assembly.GetExecutingAssembly().Location;
        if (!fromTemp)
        {
            dir = Path.GetDirectoryName(self);
            bool wipe = false;
            if (!silent)
            {
                if (MessageBox.Show("Remove " + AppName + " from this PC?", AppName, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return 0;
                wipe = Directory.Exists(UserDataDir) && MessageBox.Show(
                    "Also delete your saved builds, captured elites and settings?\n\nChoose No to keep them for a later reinstall. Templates in your Guild Wars folder are never touched.",
                    AppName, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
            }
            CloseRunningApp(dir);
            // run from a temp copy so the install folder (including this exe) can be deleted
            string tmp = Path.Combine(Path.GetTempPath(), "GWCompanion-uninstall-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe");
            File.Copy(self, tmp, true);
            ProcessStartInfo psi = new ProcessStartInfo(tmp, "/uninstall2 " + (silent ? "/S " : "") + (wipe ? "/purge " : "") + "/pid=" + Process.GetCurrentProcess().Id + " \"/D=" + dir + "\"");
            psi.UseShellExecute = false;
            Process.Start(psi);
            return 0;
        }
        // wait for the original Uninstall.exe to exit so its file can be deleted
        if (parentPid > 0)
        {
            try { Process.GetProcessById(parentPid).WaitForExit(15000); } catch (ArgumentException) { /* already gone */ }
        }
        Thread.Sleep(300);
        for (int i = 0; i < 10 && Directory.Exists(dir); i++)
        {
            try { Directory.Delete(dir, true); } catch (IOException) { Thread.Sleep(500); } catch (UnauthorizedAccessException) { Thread.Sleep(500); }
        }
        foreach (string l in new[] { StartMenuLink, DesktopLink }) if (File.Exists(l)) File.Delete(l);
        Registry.CurrentUser.DeleteSubKeyTree(RegKey, false);
        if (purge && Directory.Exists(UserDataDir))
        {
            for (int i = 0; i < 6 && Directory.Exists(UserDataDir); i++)
            {
                try { Directory.Delete(UserDataDir, true); } catch (IOException) { Thread.Sleep(500); } catch (UnauthorizedAccessException) { Thread.Sleep(500); }
            }
        }
        if (!silent) MessageBox.Show(AppName + " was removed.", AppName, MessageBoxButtons.OK, MessageBoxIcon.Information);
        // delete this temp copy after exit
        ProcessStartInfo del = new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 > nul & del \"" + self + "\"");
        del.CreateNoWindow = true; del.UseShellExecute = false;
        Process.Start(del);
        return 0;
    }
}

class SetupForm : Form
{
    readonly TextBox path = new TextBox();
    readonly CheckBox desktop = new CheckBox();
    readonly CheckBox launch = new CheckBox();
    readonly Button install = new Button();
    readonly Button browse = new Button();
    readonly ProgressBar bar = new ProgressBar();
    readonly Label status = new Label();
    string installedDir;

    public SetupForm()
    {
        Text = Setup.AppName + " " + Setup.Version + " setup";
        Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(520, 330);
        BackColor = Color.FromArgb(29, 25, 19);
        ForeColor = Color.FromArgb(239, 230, 210);
        Font = new Font("Segoe UI", 10f);

        Panel band = new Panel { Dock = DockStyle.Top, Height = 92, BackColor = Color.FromArgb(19, 16, 12) };
        Image logoImg;
        using (Stream ls = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.png"))
            logoImg = ls != null ? new Bitmap(Image.FromStream(ls)) : Icon.ToBitmap();
        PictureBox logo = new PictureBox { Image = logoImg, SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(20, 16, 60, 60), BackColor = Color.Transparent };
        Label title = new Label { Text = Setup.AppName, Font = new Font("Georgia", 18f), ForeColor = Color.FromArgb(246, 216, 146), AutoSize = true, Location = new Point(90, 18) };
        Label sub = new Label { Text = "Build editor, skill browser and elite capture map", ForeColor = Color.FromArgb(171, 157, 130), AutoSize = true, Location = new Point(93, 54) };
        band.Controls.AddRange(new Control[] { logo, title, sub });

        Label pl = new Label { Text = "Install folder", AutoSize = true, Location = new Point(20, 108), ForeColor = Color.FromArgb(171, 157, 130) };
        path.Text = Setup.DefaultDir;
        path.Bounds = new Rectangle(20, 132, 390, 28);
        browse.Text = "Browse…";
        browse.Bounds = new Rectangle(418, 130, 82, 30);
        Style(browse, false);
        browse.Click += delegate
        {
            using (FolderBrowserDialog d = new FolderBrowserDialog())
            {
                d.Description = "Choose where to install " + Setup.AppName;
                if (d.ShowDialog(this) == DialogResult.OK) path.Text = Path.Combine(d.SelectedPath, "GuildWarsCompanion");
            }
        };
        desktop.Text = "Create a desktop shortcut"; desktop.Checked = true; desktop.AutoSize = true; desktop.Location = new Point(20, 172);
        launch.Text = "Open the app when setup finishes"; launch.Checked = true; launch.AutoSize = true; launch.Location = new Point(20, 200);
        bar.Bounds = new Rectangle(20, 238, 480, 14);
        status.Text = "No admin rights needed. About 13 MB.";
        status.AutoSize = false; status.Bounds = new Rectangle(20, 258, 480, 22);
        status.ForeColor = Color.FromArgb(171, 157, 130);
        install.Text = "Install";
        install.Bounds = new Rectangle(380, 284, 120, 36);
        Style(install, true);
        install.Click += OnInstall;
        AcceptButton = install;
        Shown += delegate { install.Focus(); path.SelectionLength = 0; };
        Controls.AddRange(new Control[] { band, pl, path, browse, desktop, launch, bar, status, install });
    }

    static void Style(Button b, bool primary)
    {
        b.FlatStyle = FlatStyle.Flat;
        b.FlatAppearance.BorderColor = Color.FromArgb(226, 180, 86);
        b.BackColor = primary ? Color.FromArgb(226, 180, 86) : Color.FromArgb(52, 44, 33);
        b.ForeColor = primary ? Color.FromArgb(27, 20, 8) : Color.FromArgb(239, 230, 210);
        if (primary) b.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
    }

    void OnInstall(object sender, EventArgs e)
    {
        if (installedDir != null) { Close(); return; }
        string dir = path.Text.Trim();
        if (dir.Length == 0) { status.Text = "Choose an install folder."; return; }
        bool wantDesktop = desktop.Checked;
        install.Enabled = browse.Enabled = path.Enabled = desktop.Enabled = false;
        Thread t = new Thread(delegate ()
        {
            try
            {
                string d = Setup.Install(dir, wantDesktop, delegate (int pct, string msg)
                {
                    BeginInvoke((Action)delegate { bar.Value = Math.Min(100, pct); status.Text = msg; });
                });
                BeginInvoke((Action)delegate
                {
                    installedDir = d;
                    status.Text = "Installed. Find it in the Start menu under “" + Setup.AppName + "”.";
                    install.Text = "Finish"; install.Enabled = true;
                    if (launch.Checked) { try { Setup.Launch(d); } catch (Exception ex) { status.Text = "Installed, but could not open it: " + ex.Message; } }
                });
            }
            catch (Exception ex)
            {
                BeginInvoke((Action)delegate
                {
                    status.Text = "Setup failed: " + ex.Message;
                    status.ForeColor = Color.FromArgb(224, 101, 74);
                    install.Enabled = browse.Enabled = path.Enabled = desktop.Enabled = true;
                });
            }
        });
        t.IsBackground = true;
        t.Start();
    }
}
