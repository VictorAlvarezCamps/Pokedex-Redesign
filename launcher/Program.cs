using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Pokédex Redesign")]
[assembly: AssemblyDescription("Lanzador local de la Pokédex Redesign")]
[assembly: AssemblyProduct("Pokédex Redesign")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace PokedexLauncher
{
    internal static class Program
    {
        private const string MutexName = "PokedexRedesignLauncher";
        private const int PreferredPort = 5173;

        [STAThread]
        private static void Main()
        {
            bool isFirstInstance;
            using (Mutex mutex = new Mutex(true, MutexName, out isFirstInstance))
            {
                if (!isFirstInstance)
                {
                    int runningPort = WaitForPort(3000);
                    if (runningPort > 0)
                    {
                        OpenUrl("http://127.0.0.1:" + runningPort + "/");
                    }
                    else
                    {
                        MessageBox.Show("La Pokédex Redesign ya está en marcha.\n\nBusca su icono en la bandeja del sistema.",
                            "Pokédex Redesign", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    return;
                }

                string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
                string buildDir = Path.Combine(baseDir, "build");
                string projectDir = baseDir;

                if (!File.Exists(Path.Combine(buildDir, "index.html")))
                {
                    if (File.Exists(Path.Combine(baseDir, "index.html")))
                    {
                        buildDir = baseDir;
                        DirectoryInfo parent = Directory.GetParent(baseDir);
                        projectDir = parent != null ? parent.FullName : baseDir;
                    }
                    else
                    {
                        MessageBox.Show(
                            "No se encontró la aplicación compilada (carpeta \"build\").\n\n" +
                            "Abre el proyecto, ejecuta \"npm run build\" y vuelve a iniciar este acceso directo.",
                            "Pokédex Redesign", MessageBoxButtons.OK, MessageBoxIcon.Error);
                        return;
                    }
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                HttpServer server = new HttpServer(buildDir);
                try
                {
                    server.Start(PreferredPort);
                }
                catch (Exception ex)
                {
                    MessageBox.Show("No se pudo iniciar el servidor local.\n\n" + ex.Message,
                        "Pokédex Redesign", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                WritePortFile(server.Port);
                string url = "http://127.0.0.1:" + server.Port + "/";
                OpenUrl(url);

                using (LauncherContext context = new LauncherContext(server, url, projectDir))
                {
                    Application.Run(context);
                }

                server.Stop();
                DeletePortFile();
                GC.KeepAlive(mutex);
            }
        }

        internal static void OpenUrl(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch (Exception ex)
            {
                MessageBox.Show("No se pudo abrir el navegador.\n\n" + ex.Message,
                    "Pokédex Redesign", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private static string PortFilePath()
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "PokedexRedesign");
            return Path.Combine(dir, "port.txt");
        }

        private static void WritePortFile(int port)
        {
            try
            {
                string path = PortFilePath();
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllText(path, port.ToString());
            }
            catch
            {
                // El archivo del puerto es solo una ayuda para abrir otra ventana.
            }
        }

        private static int ReadPortFile()
        {
            try
            {
                string path = PortFilePath();
                if (!File.Exists(path)) return 0;
                int port;
                if (int.TryParse(File.ReadAllText(path).Trim(), out port) && port > 0 && port < 65536)
                {
                    return port;
                }
            }
            catch
            {
            }
            return 0;
        }

        private static void DeletePortFile()
        {
            try { File.Delete(PortFilePath()); } catch { }
        }

        private static int WaitForPort(int timeoutMs)
        {
            DateTime deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            do
            {
                int port = ReadPortFile();
                if (port > 0) return port;
                Thread.Sleep(150);
            }
            while (DateTime.UtcNow < deadline);
            return 0;
        }
    }

    internal sealed class LauncherContext : ApplicationContext
    {
        private readonly string url;
        private readonly NotifyIcon tray;
        private readonly Icon icon;

        public LauncherContext(HttpServer server, string url, string projectDir)
        {
            this.url = url;

            Icon loaded = null;
            try { loaded = new Icon(Path.Combine(server.Root, "favicon.ico")); } catch { }
            icon = loaded != null ? loaded : SystemIcons.Application;

            ContextMenu menu = new ContextMenu();
            menu.MenuItems.Add(new MenuItem("Abrir Pokédex", OnOpen));
            menu.MenuItems.Add(new MenuItem("Abrir carpeta del proyecto", delegate { OpenFolder(projectDir); }));
            menu.MenuItems.Add(new MenuItem("-"));
            menu.MenuItems.Add(new MenuItem("Salir", OnExit));

            tray = new NotifyIcon();
            tray.Icon = icon;
            tray.Text = "Pokédex Redesign · " + url;
            tray.ContextMenu = menu;
            tray.DoubleClick += OnOpen;
            tray.Visible = true;
            tray.ShowBalloonTip(4000, "Pokédex Redesign",
                "En marcha en " + url + "\nDoble clic en el icono para abrirla de nuevo.", ToolTipIcon.Info);
        }

        private void OnOpen(object sender, EventArgs e)
        {
            Program.OpenUrl(url);
        }

        private static void OpenFolder(string folder)
        {
            try { Process.Start("explorer.exe", "\"" + folder + "\""); } catch { }
        }

        private void OnExit(object sender, EventArgs e)
        {
            ExitThread();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                tray.Visible = false;
                tray.Dispose();
                if (icon != SystemIcons.Application) icon.Dispose();
            }
            base.Dispose(disposing);
        }
    }

    internal sealed class HttpServer
    {
        public string Root { get; private set; }
        public int Port { get; private set; }

        private TcpListener listener;
        private Thread thread;
        private volatile bool running;

        public HttpServer(string root)
        {
            Root = Path.GetFullPath(root);
        }

        public void Start(int preferredPort)
        {
            Exception lastError = null;
            for (int port = preferredPort; port < preferredPort + 50 && port < 65535; port++)
            {
                TcpListener candidate = null;
                try
                {
                    candidate = new TcpListener(IPAddress.Loopback, port);
                    candidate.Start();
                    listener = candidate;
                    Port = port;
                    break;
                }
                catch (Exception ex)
                {
                    lastError = ex;
                    if (candidate != null)
                    {
                        try { candidate.Stop(); } catch { }
                    }
                }
            }

            if (listener == null)
            {
                throw new InvalidOperationException(
                    "No se encontró un puerto libre entre " + preferredPort + " y " + (preferredPort + 49) + ".",
                    lastError);
            }

            running = true;
            thread = new Thread(Loop);
            thread.IsBackground = true;
            thread.Name = "PokedexHttpServer";
            thread.Start();
        }

        public void Stop()
        {
            running = false;
            try { if (listener != null) listener.Stop(); } catch { }
        }

        private void Loop()
        {
            while (running)
            {
                TcpClient client;
                try
                {
                    client = listener.AcceptTcpClient();
                }
                catch (Exception)
                {
                    if (!running) return;
                    continue;
                }
                ThreadPool.QueueUserWorkItem(HandleClient, client);
            }
        }

        private void HandleClient(object state)
        {
            TcpClient client = (TcpClient)state;
            try
            {
                client.ReceiveTimeout = 5000;
                client.SendTimeout = 5000;
                NetworkStream stream = client.GetStream();

                MemoryStream received = new MemoryStream();
                byte[] buffer = new byte[4096];
                bool complete = false;

                while (received.Length < 32768)
                {
                    int read;
                    try { read = stream.Read(buffer, 0, buffer.Length); }
                    catch (IOException) { return; }
                    catch (SocketException) { return; }
                    if (read <= 0) break;
                    received.Write(buffer, 0, read);
                    if (HasHeaderEnd(received.GetBuffer(), (int)received.Length))
                    {
                        complete = true;
                        break;
                    }
                }

                if (!complete)
                {
                    WriteResponse(stream, 400, "Bad Request", "text/plain; charset=utf-8",
                        Encoding.UTF8.GetBytes("Solicitud no válida"), false);
                    return;
                }

                string requestText = Encoding.ASCII.GetString(received.GetBuffer(), 0, (int)received.Length);
                int lineEnd = requestText.IndexOf('\n');
                string firstLine = (lineEnd >= 0 ? requestText.Substring(0, lineEnd) : requestText).Trim();
                string[] parts = firstLine.Split(' ');
                if (parts.Length < 2)
                {
                    WriteResponse(stream, 400, "Bad Request", "text/plain; charset=utf-8",
                        Encoding.UTF8.GetBytes("Solicitud no válida"), false);
                    return;
                }

                string method = parts[0].ToUpperInvariant();
                bool headOnly = method == "HEAD";
                if (method != "GET" && method != "HEAD")
                {
                    WriteResponse(stream, 405, "Method Not Allowed", "text/plain; charset=utf-8",
                        Encoding.UTF8.GetBytes("Método no permitido"), headOnly);
                    return;
                }

                string rawUrl = parts[1];
                int queryIndex = rawUrl.IndexOf('?');
                string rawPath = queryIndex >= 0 ? rawUrl.Substring(0, queryIndex) : rawUrl;

                if (rawPath == "/__pokedex_ping")
                {
                    WriteResponse(stream, 200, "OK", "text/plain; charset=utf-8",
                        Encoding.ASCII.GetBytes("pokedex"), headOnly);
                    return;
                }

                string decodedPath;
                try { decodedPath = Uri.UnescapeDataString(rawPath); }
                catch { decodedPath = "/"; }

                string relative = decodedPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string fullPath = Path.GetFullPath(Path.Combine(Root, relative));
                string rootPrefix = Root.EndsWith(Path.DirectorySeparatorChar.ToString())
                    ? Root
                    : Root + Path.DirectorySeparatorChar;

                bool insideRoot = fullPath.StartsWith(rootPrefix, StringComparison.OrdinalIgnoreCase)
                    || string.Equals(fullPath, Root, StringComparison.OrdinalIgnoreCase);
                if (!insideRoot)
                {
                    WriteResponse(stream, 403, "Forbidden", "text/plain; charset=utf-8",
                        Encoding.UTF8.GetBytes("Acceso denegado"), headOnly);
                    return;
                }

                if (Directory.Exists(fullPath)) fullPath = Path.Combine(fullPath, "index.html");
                if (!File.Exists(fullPath))
                {
                    if (Path.GetExtension(fullPath).Length == 0)
                    {
                        fullPath = Path.Combine(Root, "index.html");
                    }
                    else
                    {
                        WriteResponse(stream, 404, "Not Found", "text/plain; charset=utf-8",
                            Encoding.UTF8.GetBytes("Recurso no encontrado"), headOnly);
                        return;
                    }
                }

                byte[] content = File.ReadAllBytes(fullPath);
                WriteResponse(stream, 200, "OK", ContentTypeFor(fullPath), content, headOnly);
            }
            catch (Exception)
            {
                // Una petición cancelada por el navegador no debe detener el servidor.
            }
            finally
            {
                try { client.Close(); } catch { }
            }
        }

        private static bool HasHeaderEnd(byte[] data, int length)
        {
            for (int i = 0; i < length - 3; i++)
            {
                if (data[i] == 13 && data[i + 1] == 10 && data[i + 2] == 13 && data[i + 3] == 10) return true;
            }
            for (int i = 0; i < length - 1; i++)
            {
                if (data[i] == 10 && data[i + 1] == 10) return true;
            }
            return false;
        }

        private static void WriteResponse(NetworkStream stream, int status, string reason, string contentType,
            byte[] body, bool headOnly)
        {
            StringBuilder header = new StringBuilder();
            header.Append("HTTP/1.1 ").Append(status).Append(' ').Append(reason).Append("\r\n");
            header.Append("Content-Type: ").Append(contentType).Append("\r\n");
            header.Append("Content-Length: ").Append(body.Length).Append("\r\n");
            header.Append("Cache-Control: no-cache\r\n");
            header.Append("X-Content-Type-Options: nosniff\r\n");
            header.Append("Connection: close\r\n\r\n");

            byte[] headerBytes = Encoding.ASCII.GetBytes(header.ToString());
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!headOnly && body.Length > 0) stream.Write(body, 0, body.Length);
            stream.Flush();
        }

        private static string ContentTypeFor(string path)
        {
            switch (Path.GetExtension(path).ToLowerInvariant())
            {
                case ".html":
                case ".htm": return "text/html; charset=utf-8";
                case ".js": return "application/javascript; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".json":
                case ".map": return "application/json; charset=utf-8";
                case ".ico": return "image/x-icon";
                case ".png": return "image/png";
                case ".jpg":
                case ".jpeg": return "image/jpeg";
                case ".gif": return "image/gif";
                case ".svg": return "image/svg+xml";
                case ".webp": return "image/webp";
                case ".woff": return "font/woff";
                case ".woff2": return "font/woff2";
                case ".ttf": return "font/ttf";
                case ".txt":
                case ".md": return "text/plain; charset=utf-8";
                default: return "application/octet-stream";
            }
        }
    }
}
