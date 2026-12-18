// Manage only this application's private-network, local-subnet inbound rule.
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execute = promisify(execFile);
const quote = value => "'" + String(value).replaceAll("'", "''") + "'";
const encode = script => Buffer.from(script, 'utf16le').toString('base64');
const run = script => execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encode(script)],
  { windowsHide: true, timeout: 120000, maxBuffer: 1024 * 1024 });

async function firewall(port, allow = false) {
  if (process.platform !== 'win32' || !Number.isInteger(port) || port < 1 || port > 65535)
    return { message:'Firewall Windows belum tersedia.' };
  const name = 'Blessing Kart Racing LAN ' + port;
  const program = process.execPath;
  const check = `$ErrorActionPreference='Stop'; $r=Get-NetFirewallRule -DisplayName ${quote(name)} -ErrorAction SilentlyContinue | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' -and $_.Profile -eq 'Private' } | Where-Object { $a=Get-NetFirewallApplicationFilter -AssociatedNetFirewallRule $_; $p=Get-NetFirewallPortFilter -AssociatedNetFirewallRule $_; $n=Get-NetFirewallAddressFilter -AssociatedNetFirewallRule $_; $a.Program -eq ${quote(program)} -and $p.Protocol -eq 'TCP' -and $p.LocalPort -eq '${port}' -and $n.RemoteAddress -contains 'LocalSubnet' }; if ($r) { 'enabled' } else { 'missing' }`;
  try {
    if ((await run(check)).stdout.trim() === 'enabled')
      return { enabled:true, message:'Aturan Firewall untuk jaringan privat tersedia.' };
    if (!allow) return { enabled:false, message:'Izin Firewall privat belum ditemukan. Gunakan tombol izin jika PC lain tidak dapat terhubung.' };
    const install = `$ErrorActionPreference='Stop'; Get-NetFirewallRule -DisplayName ${quote(name)} -ErrorAction SilentlyContinue | Remove-NetFirewallRule; New-NetFirewallRule -DisplayName ${quote(name)} -Direction Inbound -Action Allow -Enabled True -Profile Private -Protocol TCP -LocalPort ${port} -RemoteAddress LocalSubnet -Program ${quote(program)} | Out-Null`;
    // Windows displays its standard administrator consent prompt.
    await run(`$ErrorActionPreference='Stop'; $p=Start-Process powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList @('-NoProfile','-NonInteractive','-EncodedCommand','${encode(install)}'); if ($p.ExitCode -ne 0) { exit 1 }`);
    const enabled = (await run(check)).stdout.trim() === 'enabled';
    return { enabled, message:enabled ? 'Izin Firewall privat berhasil ditambahkan.' : 'Izin Firewall belum terpasang.' };
  } catch {
    return { enabled:false, message:'Izin Firewall belum dapat ditetapkan. Periksa persetujuan administrator atau kebijakan TI.' };
  }
}
module.exports = { firewall };
