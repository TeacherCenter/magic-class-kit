set base to POSIX path of (path to resource "desktop.cjs")
set jobName to "local.magicclasskit.editor"
try
  do shell script "/bin/launchctl list " & jobName
  do shell script "/bin/launchctl start " & jobName
on error
  do shell script "/bin/launchctl submit -l " & jobName & " -- /usr/local/bin/node " & quoted form of base
end try
repeat 80 times
  try
    set reply to do shell script "/usr/bin/curl --max-time 2 -fsS http://127.0.0.1:49371/awake"
    if reply is "Magic Class Kit desktop" then
      do shell script "/usr/bin/open -na 'Google Chrome' --args --app=http://127.0.0.1:49371/"
      return
    end if
  end try
  delay 0.15
end repeat
display alert "Magic Class Kit could not start" message "Check that Node and Chrome are installed and that port 49371 is available."
