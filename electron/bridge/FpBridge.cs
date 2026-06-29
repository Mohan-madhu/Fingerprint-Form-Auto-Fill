using System;
using System.Collections.Generic;
using MANTRA;

// FpBridge.exe — thin CLI wrapper around MANTRA.MFS100.dll
// Called by the Electron main process via child_process.spawn.
//
// Commands:
//   FpBridge.exe capture              → stdout: SUCCESS:<quality>:<iso_base64>
//   FpBridge.exe match                → stdin: probe + gallery; stdout: SCORE:<int>
//   FpBridge.exe identify             → stdin: probe + all galleries; stdout: BEST:<index>:<score>:<count>

class FpBridge
{
    [System.STAThread]
    static int Main(string[] args)
    {
        if (args.Length == 0)
        {
            Console.Error.WriteLine("Usage: FpBridge.exe capture | match <t1> <t2>");
            return 1;
        }

        try
        {
            switch (args[0].ToLower())
            {
                case "capture":
                    int ms = args.Length >= 2 ? int.Parse(args[1]) : 30000;
                    return DoCapture(ms);
                case "match":
                    // Read templates from stdin (one per line) to avoid
                    // Windows command-line argument mangling of base64 chars.
                    string probe64   = Console.ReadLine();
                    string gallery64 = Console.ReadLine();
                    if (string.IsNullOrEmpty(probe64) || string.IsNullOrEmpty(gallery64))
                    {
                        Console.Error.WriteLine("match: expected 2 base64 lines on stdin");
                        return 1;
                    }
                    return DoMatch(probe64.Trim(), gallery64.Trim());
                case "identify":
                    string identifyProbe64 = Console.ReadLine();
                    var galleries64 = new List<string>();
                    string galleryLine;
                    while ((galleryLine = Console.ReadLine()) != null)
                    {
                        galleryLine = galleryLine.Trim();
                        if (galleryLine.Length > 0) galleries64.Add(galleryLine);
                    }
                    if (string.IsNullOrEmpty(identifyProbe64) || galleries64.Count == 0)
                    {
                        Console.Error.WriteLine("identify: expected a probe and at least one gallery template on stdin");
                        return 1;
                    }
                    return DoIdentify(identifyProbe64.Trim(), galleries64);
                default:
                    Console.Error.WriteLine("Unknown command: " + args[0]);
                    return 1;
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("FATAL:" + ex.Message);
            return 1;
        }
    }

    static int DoCapture(int timeoutMs = 30000)
    {
        var fp = new MFS100();
        try
        {
            int ret = fp.Init();
            if (ret != 0)
            {
                Console.Error.WriteLine("INIT_ERROR:" + fp.GetErrorMsg(ret));
                return 1;
            }

            var fd = new FingerData();
            // IsDetectFinger=false: wait for the full timeout for any finger contact.
            // true requires live-finger-detection hardware signal which exits immediately
            // if LFD is not triggered, causing the 2-second bail-out.
            ret = fp.AutoCapture(ref fd, timeoutMs, false, false);
            if (ret != 0)
            {
                Console.Error.WriteLine("CAPTURE_ERROR:" + fp.GetErrorMsg(ret));
                return 1;
            }

            if (fd.ISOTemplate == null || fd.ISOTemplate.Length == 0)
            {
                Console.Error.WriteLine("CAPTURE_ERROR:No template data returned");
                return 1;
            }

            // Output: SUCCESS:<quality>:<iso_template_base64>
            Console.WriteLine("SUCCESS:" + fd.Quality + ":" + Convert.ToBase64String(fd.ISOTemplate));
            return 0;
        }
        finally
        {
            fp.Uninit();
            fp.Dispose();
        }
    }

    static int DoMatch(string probe64, string gallery64)
    {
        byte[] probe   = Convert.FromBase64String(probe64);
        byte[] gallery = Convert.FromBase64String(gallery64);

        var fp = new MFS100();
        bool initialized = false;
        try
        {
            // MatchISO still requires an initialized MFS100 SDK context. Calling
            // it on a new MFS100 instance returns -1309 (Device Not Initialized).
            int ret = fp.Init();
            if (ret != 0)
            {
                Console.Error.WriteLine("INIT_ERROR:" + fp.GetErrorMsg(ret) + " (code=" + ret + ")");
                return 1;
            }
            initialized = true;

            int score = 0;
            ret = fp.MatchISO(probe, gallery, ref score);
            if (ret != 0)
            {
                Console.Error.WriteLine("MATCH_ERROR:" + fp.GetErrorMsg(ret) + " (code=" + ret + ")");
                return 1;
            }

            // Output: SCORE:<int>  (0 = no match, higher = better)
            Console.WriteLine("SCORE:" + score);
            return 0;
        }
        finally
        {
            if (initialized) fp.Uninit();
            fp.Dispose();
        }
    }

    static int DoIdentify(string probe64, List<string> galleries64)
    {
        byte[] probe = Convert.FromBase64String(probe64);
        var fp = new MFS100();
        bool initialized = false;
        try
        {
            int ret = fp.Init();
            if (ret != 0)
            {
                Console.Error.WriteLine("INIT_ERROR:" + fp.GetErrorMsg(ret) + " (code=" + ret + ")");
                return 1;
            }
            initialized = true;

            int bestIndex = -1;
            int bestScore = 0;
            int successfulComparisons = 0;

            for (int i = 0; i < galleries64.Count; i++)
            {
                try
                {
                    byte[] gallery = Convert.FromBase64String(galleries64[i]);
                    int score = 0;
                    ret = fp.MatchISO(probe, gallery, ref score);
                    if (ret != 0)
                    {
                        Console.Error.WriteLine("GALLERY_ERROR:" + i + ":" + fp.GetErrorMsg(ret) + " (code=" + ret + ")");
                        continue;
                    }

                    successfulComparisons++;
                    if (bestIndex < 0 || score > bestScore)
                    {
                        bestIndex = i;
                        bestScore = score;
                    }
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("GALLERY_ERROR:" + i + ":" + ex.Message);
                }
            }

            if (successfulComparisons == 0)
            {
                Console.Error.WriteLine("IDENTIFY_ERROR:No valid gallery templates could be compared");
                return 1;
            }

            Console.WriteLine("BEST:" + bestIndex + ":" + bestScore + ":" + successfulComparisons);
            return 0;
        }
        finally
        {
            if (initialized) fp.Uninit();
            fp.Dispose();
        }
    }
}
