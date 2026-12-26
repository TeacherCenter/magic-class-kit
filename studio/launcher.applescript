set base to POSIX path of (path to resource "desktop.cjs")
set jobName to "local.magicclasskit.editor"
try
  do shell script "/bin/launchctl list " & jobName
  do shell script "/bin/launchctl start " & jobName
on error
  try
    set nodePath to do shell script "for n in /opt/homebrew/bin/node /usr/local/bin/node; do if [ -x \"$n\" ]; then echo \"$n\"; exit 0; fi; done; exit 1"
  on error
    display alert "Magic Class Kit needs Node.js" message "Node.js was not found on this Mac. Install it from nodejs.org, then open Magic Class Kit again. Your saved projects are not affected."
    return
  end try
  do shell script "/bin/launchctl submit -l " & jobName & " -- " & quoted form of nodePath & " " & quoted form of base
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
