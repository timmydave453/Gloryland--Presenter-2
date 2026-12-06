const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const path=require('node:path');

const script=String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
try {
  Add-Type -AssemblyName System.Speech
  $installed = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  $recognizer = $installed | Where-Object { $_.Culture.Name -eq 'en-US' } | Select-Object -First 1
  if (-not $recognizer) { $recognizer = $installed | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1 }
  if (-not $recognizer) { [Console]::WriteLine('ERROR No Windows English speech recognizer is installed.'); exit 1 }
  $engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new($recognizer)
  $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
  $engine.SetInputToDefaultAudioDevice()
  [Console]::WriteLine('READY')
  while ($true) {
    $result = $engine.Recognize([TimeSpan]::FromSeconds(8))
    if ($result -and $result.Text -and $result.Confidence -ge 0.38) {
      [Console]::WriteLine('TEXT ' + $result.Text)
    }
  }
} catch {
  [Console]::WriteLine('ERROR Windows speech could not start or lost access to the microphone.')
  exit 1
}`;

function startSpeech(send) {
  const executable=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  const child=spawn(executable,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  let isStopping=false;
  lines.on('line',line=>{
    if(isStopping) return;
    if(line==='READY') send({state:'ready'});
    if(line.startsWith('TEXT ')) send({text:line.slice(5,585)});
    if(line.startsWith('ERROR ')) send({error:line.slice(6)});
  });
  child.once('error',()=>send({error:'Windows speech could not start.'}));
  child.once('close',()=>{lines.close();send({state:'stopped'});});
  return ()=>{isStopping=true;child.kill();};
}
module.exports={startSpeech};
