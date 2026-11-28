' Warrenwick Pocket: starts the local server (hidden, if it is not running yet) and opens the game in its own window.
Option Explicit
Const URL = "http://127.0.0.1:8123/"
Dim sh, fso, here, i, edge
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)

Function ServerUp()
  Dim http
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 500, 500, 500, 500
  http.open "GET", URL & "manifest.json", False
  http.send
  ServerUp = False
  If Err.Number = 0 Then ServerUp = (InStr(http.responseText, "Warrenwick") > 0)
  On Error GoTo 0
End Function

If Not ServerUp() Then
  On Error Resume Next
  sh.Run "node """ & here & "\serve.js"" 8123", 0, False
  If Err.Number <> 0 Then
    MsgBox "Node.js was not found, the game server cannot start.", 16, "Warrenwick Pocket"
    WScript.Quit 1
  End If
  On Error GoTo 0
  For i = 1 To 40
    If ServerUp() Then Exit For
    WScript.Sleep 250
  Next
End If

If Not ServerUp() Then
  MsgBox "The game server did not start (is port 8123 used by another program?).", 16, "Warrenwick Pocket"
  WScript.Quit 1
End If

edge = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe"
If fso.FileExists(edge) Then
  sh.Run """" & edge & """ --app=" & URL & " --window-size=480,900", 1, False
Else
  sh.Run URL, 1, False
End If
