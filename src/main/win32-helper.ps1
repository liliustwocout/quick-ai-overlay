$ErrorActionPreference = 'Stop'

[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -AssemblyName System.Drawing

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class Win32Overlay {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

    [DllImport("dwmapi.dll")]
    public static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);

    [DllImport("user32.dll", EntryPoint = "GetWindowLong")]
    private static extern int GetWindowLong32(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")]
    private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", EntryPoint = "SetWindowLong")]
    private static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);

    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtr")]
    private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll")]
    public static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);

    [DllImport("user32.dll")]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);

    [DllImport("user32.dll")]
    private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, out IntPtr pvParam, uint fWinIni);

    [DllImport("user32.dll")]
    private static extern uint MapVirtualKeyEx(uint uCode, uint uMapType, IntPtr dwhkl);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int ToUnicodeEx(uint wVirtKey, uint wScanCode, byte[] lpKeyState, StringBuilder pwszBuff, int cchBuff, uint wFlags, IntPtr dwhkl);

    public const int GWL_STYLE = -16;
    public const int GWL_EXSTYLE = -20;
    public const long WS_CAPTION = 0x00C00000L;
    public const long WS_THICKFRAME = 0x00040000L;
    public const long WS_SYSMENU = 0x00080000L;
    public const long WS_MINIMIZEBOX = 0x00020000L;
    public const long WS_MAXIMIZEBOX = 0x00010000L;
    public const long WS_BORDER = 0x00800000L;
    public const long WS_POPUP = 0x80000000L;
    public const long WS_EX_LAYERED = 0x00080000L;
    public const long WS_EX_TOOLWINDOW = 0x00000080L;
    public const long WS_EX_APPWINDOW = 0x00040000L;
    public const uint LWA_ALPHA = 0x00000002;
    public const int DWMWA_NCRENDERING_POLICY = 2;
    public const int DWMNCRP_DISABLED = 1;
    public const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
    public const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
    public const int DWMWCP_DONOTROUND = 1;
    public const int DWMWA_BORDER_COLOR = 34;
    public const int DWMWA_CAPTION_COLOR = 35;
    public const int DWMWA_COLOR_NONE = unchecked((int)0xFFFFFFFE);
    public const int SW_HIDE = 0;
    public const int SW_SHOW = 5;
    public const int SW_SHOWNOACTIVATE = 4;
    public const int SW_RESTORE = 9;
    public const uint SWP_NOACTIVATE = 0x0010;
    public const uint SWP_SHOWWINDOW = 0x0040;
    public const uint SWP_FRAMECHANGED = 0x0020;
    public const uint SWP_NOMOVE = 0x0002;
    public const uint SWP_NOSIZE = 0x0001;
    public const uint SWP_NOZORDER = 0x0004;
    public const uint WM_CLOSE = 0x0010;
    private const uint SPI_GETDEFAULTINPUTLANG = 0x0059;
    private const int VK_CONTROL = 0x11;
    private const int VK_MENU = 0x12;
    // Leaves the keyboard state alone, so a pending dead key is not swallowed.
    private const uint TOUNICODE_KEEP_STATE = 0x4;

    public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);

    public static void InitDpi() {
        try {
            // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
            SetProcessDpiAwarenessContext(new IntPtr(-4));
        } catch {
        }
    }

    public static long GetStyle(IntPtr hWnd) {
        if (IntPtr.Size == 8) {
            return GetWindowLongPtr64(hWnd, GWL_STYLE).ToInt64();
        }
        return GetWindowLong32(hWnd, GWL_STYLE);
    }

    public static void SetStyle(IntPtr hWnd, long style) {
        if (IntPtr.Size == 8) {
            SetWindowLongPtr64(hWnd, GWL_STYLE, new IntPtr(style));
        } else {
            SetWindowLong32(hWnd, GWL_STYLE, unchecked((int)style));
        }
    }

    public static long GetExStyle(IntPtr hWnd) {
        if (IntPtr.Size == 8) {
            return GetWindowLongPtr64(hWnd, GWL_EXSTYLE).ToInt64();
        }
        return GetWindowLong32(hWnd, GWL_EXSTYLE);
    }

    public static void SetExStyle(IntPtr hWnd, long style) {
        if (IntPtr.Size == 8) {
            SetWindowLongPtr64(hWnd, GWL_EXSTYLE, new IntPtr(style));
        } else {
            SetWindowLong32(hWnd, GWL_EXSTYLE, unchecked((int)style));
        }
    }

    public static RECT GetVisibleRect(IntPtr hWnd) {
        RECT winRect;
        GetWindowRect(hWnd, out winRect);
        RECT extRect;
        if (DwmGetWindowAttribute(hWnd, DWMWA_EXTENDED_FRAME_BOUNDS, out extRect, Marshal.SizeOf(typeof(RECT))) == 0) {
            if (extRect.Right > extRect.Left && extRect.Bottom > extRect.Top) {
                return extRect;
            }
        }
        return winRect;
    }

    public static void SetBoundsCompensated(IntPtr hWnd, int x, int y, int width, int height, uint extraFlags) {
        RECT winRect;
        GetWindowRect(hWnd, out winRect);
        RECT extRect = GetVisibleRect(hWnd);

        int insetLeft = Math.Max(0, extRect.Left - winRect.Left);
        int insetTop = Math.Max(0, extRect.Top - winRect.Top);
        int insetRight = Math.Max(0, winRect.Right - extRect.Right);
        int insetBottom = Math.Max(0, winRect.Bottom - extRect.Bottom);

        int adjX = x - insetLeft;
        int adjY = y - insetTop;
        int adjW = Math.Max(100, width + insetLeft + insetRight);
        int adjH = Math.Max(100, height + insetTop + insetBottom);

        SetWindowPos(hWnd, HWND_TOPMOST, adjX, adjY, adjW, adjH, extraFlags);
    }

    public static IntPtr GetDefaultKeyboardLayout() {
        IntPtr layout;
        return SystemParametersInfo(SPI_GETDEFAULTINPUTLANG, 0, out layout, 0) ? layout : IntPtr.Zero;
    }

    // Letters that type a character together with AltGr, which Windows reports as Ctrl+Alt.
    public static string GetAltGrLetters(IntPtr layout) {
        byte[] state = new byte[256];
        state[VK_CONTROL] = 0x80;
        state[VK_MENU] = 0x80;
        StringBuilder letters = new StringBuilder();
        for (uint vk = 'A'; vk <= 'Z'; vk++) {
            StringBuilder typed = new StringBuilder(8);
            uint scanCode = MapVirtualKeyEx(vk, 0, layout);
            if (ToUnicodeEx(vk, scanCode, state, typed, typed.Capacity, TOUNICODE_KEEP_STATE, layout) != 0) {
                letters.Append((char)vk);
            }
        }
        return letters.ToString();
    }

    public static string GetClass(IntPtr hWnd) {
        StringBuilder sb = new StringBuilder(256);
        GetClassName(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public static string GetTitle(IntPtr hWnd) {
        StringBuilder sb = new StringBuilder(512);
        GetWindowText(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public static List<IntPtr> ListChromeWindowsForPid(uint targetPid) {
        List<IntPtr> result = new List<IntPtr>();
        EnumWindows((hWnd, lParam) => {
            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            if (pid == targetPid && GetClass(hWnd) == "Chrome_WidgetWin_1") {
                RECT r;
                if (GetWindowRect(hWnd, out r)) {
                    int w = r.Right - r.Left;
                    int h = r.Bottom - r.Top;
                    if (w > 20 && h > 20) {
                        result.Add(hWnd);
                    }
                }
            }
            return true;
        }, IntPtr.Zero);
        return result;
    }

    public static void ApplyOpacity(IntPtr hWnd, int alpha) {
        long exStyle = GetExStyle(hWnd);
        if ((exStyle & WS_EX_LAYERED) == 0) {
            SetExStyle(hWnd, exStyle | WS_EX_LAYERED);
        }
        byte clamped = (byte)Math.Max(3, Math.Min(255, alpha));
        SetLayeredWindowAttributes(hWnd, 0, clamped, LWA_ALPHA);
    }

    public static void HideFromTaskbar(IntPtr hWnd) {
        long exStyle = GetExStyle(hWnd);
        if ((exStyle & WS_EX_TOOLWINDOW) == 0 || (exStyle & WS_EX_APPWINDOW) != 0) {
            bool wasVisible = IsWindowVisible(hWnd);
            if (wasVisible) {
                ShowWindow(hWnd, SW_HIDE);
            }
            long next = (exStyle | WS_EX_TOOLWINDOW | WS_EX_LAYERED) & ~WS_EX_APPWINDOW;
            SetExStyle(hWnd, next);
            SetWindowPos(hWnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }

    public static void StripWindowChrome(IntPtr hWnd) {
        long style = GetStyle(hWnd);
        long stripMask = WS_CAPTION | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_BORDER;
        bool styleChanged = (style & stripMask) != 0 || (style & WS_POPUP) == 0;
        if (styleChanged) {
            long nextStyle = (style & ~stripMask) | WS_POPUP;
            SetStyle(hWnd, nextStyle);
        }

        try {
            int corner = DWMWCP_DONOTROUND;
            DwmSetWindowAttribute(hWnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref corner, sizeof(int));
        } catch {
        }
        try {
            int none = DWMWA_COLOR_NONE;
            DwmSetWindowAttribute(hWnd, DWMWA_BORDER_COLOR, ref none, sizeof(int));
        } catch {
        }
        try {
            int none = DWMWA_COLOR_NONE;
            DwmSetWindowAttribute(hWnd, DWMWA_CAPTION_COLOR, ref none, sizeof(int));
        } catch {
        }

        if (styleChanged) {
            SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }
}
"@

[Win32Overlay]::InitDpi()

function Write-JsonResponse($obj) {
    $json = $obj | ConvertTo-Json -Compress -Depth 6
    [Console]::Out.WriteLine($json)
    [Console]::Out.Flush()
}

function Rect-ToHashtable($rect) {
    return @{
        x = [int]$rect.Left
        y = [int]$rect.Top
        width = [int]($rect.Right - $rect.Left)
        height = [int]($rect.Bottom - $rect.Top)
    }
}

function Capture-ScreenJpegBase64([int]$x, [int]$y, [int]$w, [int]$h, [int]$maxW, [int]$maxH, [int]$quality) {
    $srcW = [Math]::Max(1, $w)
    $srcH = [Math]::Max(1, $h)
    $bmp = $null
    $gfx = $null
    $scaled = $null
    $scaledGfx = $null
    $ms = $null
    try {
        $bmp = New-Object System.Drawing.Bitmap($srcW, $srcH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
        $gfx = [System.Drawing.Graphics]::FromImage($bmp)
        $gfx.CopyFromScreen($x, $y, 0, 0, (New-Object System.Drawing.Size($srcW, $srcH)), [System.Drawing.CopyPixelOperation]::SourceCopy)

        $target = $bmp
        $outW = $srcW
        $outH = $srcH
        if ($srcW -gt $maxW -or $srcH -gt $maxH) {
            $scale = [Math]::Min($maxW / [double]$srcW, $maxH / [double]$srcH)
            $outW = [Math]::Max(1, [int][Math]::Round($srcW * $scale))
            $outH = [Math]::Max(1, [int][Math]::Round($srcH * $scale))
            $scaled = New-Object System.Drawing.Bitmap($outW, $outH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
            $scaledGfx = [System.Drawing.Graphics]::FromImage($scaled)
            $scaledGfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $scaledGfx.DrawImage($bmp, 0, 0, $outW, $outH)
            $target = $scaled
        }

        $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
        $encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
        $q = [int64][Math]::Max(30, [Math]::Min(100, $quality))
        $encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, $q)

        $ms = New-Object System.IO.MemoryStream
        $target.Save($ms, $codec, $encParams)
        $bytes = $ms.ToArray()
        return @{
            base64 = [Convert]::ToBase64String($bytes)
            width = $outW
            height = $outH
        }
    } finally {
        if ($null -ne $ms) { $ms.Dispose() }
        if ($null -ne $scaledGfx) { $scaledGfx.Dispose() }
        if ($null -ne $scaled) { $scaled.Dispose() }
        if ($null -ne $gfx) { $gfx.Dispose() }
        if ($null -ne $bmp) { $bmp.Dispose() }
    }
}

$running = $true
while ($running) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) {
        break
    }
    $trimmed = $line.Trim()
    if ($trimmed.Length -eq 0) {
        continue
    }

    $reqId = $null
    try {
        $req = $trimmed | ConvertFrom-Json
        $reqId = $req.id
        $cmd = [string]$req.cmd

        switch ($cmd) {
            'ping' {
                Write-JsonResponse @{ id = $reqId; ok = $true; pong = $true }
            }
            'exit' {
                Write-JsonResponse @{ id = $reqId; ok = $true }
                $running = $false
                break
            }
            'findBrowserPid' {
                $exeName = [string]$req.exeName
                $profileDir = ([string]$req.profileDir).ToLowerInvariant()
                $foundPid = $null
                $procs = Get-CimInstance Win32_Process -Filter "Name='$exeName'" -ErrorAction SilentlyContinue
                foreach ($p in $procs) {
                    $cmdLine = [string]$p.CommandLine
                    if ([string]::IsNullOrEmpty($cmdLine)) { continue }
                    $lower = $cmdLine.ToLowerInvariant()
                    if ($lower.Contains($profileDir) -and -not $lower.Contains('--type=')) {
                        $foundPid = [int]$p.ProcessId
                        break
                    }
                }
                Write-JsonResponse @{ id = $reqId; ok = $true; pid = $foundPid }
            }
            'listWindows' {
                $targetPid = [uint32]$req.pid
                $hwnds = [Win32Overlay]::ListChromeWindowsForPid($targetPid)
                $items = @()
                foreach ($h in $hwnds) {
                    $rect = [Win32Overlay]::GetVisibleRect($h)
                    $items += @{
                        hwnd = [int64]$h.ToInt64()
                        visible = [bool][Win32Overlay]::IsWindowVisible($h)
                        title = [Win32Overlay]::GetTitle($h)
                        rect = (Rect-ToHashtable $rect)
                    }
                }
                Write-JsonResponse @{ id = $reqId; ok = $true; windows = $items }
            }
            'adoptAndShow' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if (-not [Win32Overlay]::IsWindow($h)) {
                    Write-JsonResponse @{ id = $reqId; ok = $false; error = 'Window no longer exists' }
                    continue
                }
                if ($req.hideFromTaskbar) {
                    [Win32Overlay]::HideFromTaskbar($h)
                }
                [Win32Overlay]::ApplyOpacity($h, [int]$req.alpha)
                $flags = [Win32Overlay]::SWP_SHOWWINDOW
                if (-not $req.focus) {
                    $flags = $flags -bor [Win32Overlay]::SWP_NOACTIVATE
                }
                [Win32Overlay]::SetBoundsCompensated($h, [int]$req.x, [int]$req.y, [int]$req.width, [int]$req.height, $flags)
                if ($req.focus) {
                    if ([Win32Overlay]::IsIconic($h)) {
                        [void][Win32Overlay]::ShowWindow($h, [Win32Overlay]::SW_RESTORE)
                    }
                    [void][Win32Overlay]::SetForegroundWindow($h)
                }
                [Win32Overlay]::ApplyOpacity($h, [int]$req.alpha)
                $rect = [Win32Overlay]::GetVisibleRect($h)
                Write-JsonResponse @{ id = $reqId; ok = $true; rect = (Rect-ToHashtable $rect) }
            }
            'setOpacity' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if ([Win32Overlay]::IsWindow($h)) {
                    [Win32Overlay]::ApplyOpacity($h, [int]$req.alpha)
                }
                Write-JsonResponse @{ id = $reqId; ok = $true }
            }
            'setBounds' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if ([Win32Overlay]::IsWindow($h)) {
                    [Win32Overlay]::SetBoundsCompensated($h, [int]$req.x, [int]$req.y, [int]$req.width, [int]$req.height, [Win32Overlay]::SWP_NOACTIVATE)
                }
                Write-JsonResponse @{ id = $reqId; ok = $true }
            }
            'hide' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if ([Win32Overlay]::IsWindow($h)) {
                    [void][Win32Overlay]::ShowWindow($h, [Win32Overlay]::SW_HIDE)
                }
                Write-JsonResponse @{ id = $reqId; ok = $true }
            }
            'getRect' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                $exists = [Win32Overlay]::IsWindow($h)
                if (-not $exists) {
                    Write-JsonResponse @{ id = $reqId; ok = $true; exists = $false; visible = $false; rect = $null }
                } else {
                    $visible = [Win32Overlay]::IsWindowVisible($h)
                    $rect = [Win32Overlay]::GetVisibleRect($h)
                    Write-JsonResponse @{ id = $reqId; ok = $true; exists = $true; visible = [bool]$visible; rect = (Rect-ToHashtable $rect) }
                }
            }
            'closeWindow' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if ([Win32Overlay]::IsWindow($h)) {
                    [void][Win32Overlay]::PostMessage($h, [Win32Overlay]::WM_CLOSE, [IntPtr]::Zero, [IntPtr]::Zero)
                }
                Write-JsonResponse @{ id = $reqId; ok = $true }
            }
            'stripWindowChrome' {
                $h = [IntPtr]::new([int64]$req.hwnd)
                if ([Win32Overlay]::IsWindow($h)) {
                    [Win32Overlay]::StripWindowChrome($h)
                }
                Write-JsonResponse @{ id = $reqId; ok = $true }
            }
            'altGrLetters' {
                $letters = [Win32Overlay]::GetAltGrLetters([Win32Overlay]::GetDefaultKeyboardLayout())
                Write-JsonResponse @{ id = $reqId; ok = $true; letters = $letters }
            }
            'captureScreen' {
                $maxW = if ($null -ne $req.maxWidth) { [int]$req.maxWidth } else { 1920 }
                $maxH = if ($null -ne $req.maxHeight) { [int]$req.maxHeight } else { 1080 }
                $quality = if ($null -ne $req.quality) { [int]$req.quality } else { 82 }
                $shot = Capture-ScreenJpegBase64 ([int]$req.x) ([int]$req.y) ([int]$req.width) ([int]$req.height) $maxW $maxH $quality
                Write-JsonResponse @{ id = $reqId; ok = $true; base64 = $shot.base64; width = $shot.width; height = $shot.height }
            }
            default {
                Write-JsonResponse @{ id = $reqId; ok = $false; error = "Unknown command: $cmd" }
            }
        }
    } catch {
        Write-JsonResponse @{ id = $reqId; ok = $false; error = $_.Exception.Message }
    }
}
