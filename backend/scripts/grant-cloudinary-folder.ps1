# Run locally from the backend directory. Elevated credentials are never saved.
$ErrorActionPreference = 'Stop'
$config = & node -e "const e=require('dotenv').parse(require('fs').readFileSync('.env')); console.log(JSON.stringify({cloud:e.CLOUDINARY_CLOUD_NAME,key:e.CLOUDINARY_API_KEY}))" | ConvertFrom-Json
if ($config.cloud -notmatch '^[a-zA-Z0-9_-]+$' -or $config.key -notmatch '^\d+$') {
    throw 'Check CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY in backend/.env.'
}
$base = "https://api.cloudinary.com/v1_1/$($config.cloud)"
Write-Host "Grant Contributor on amatak in $($config.cloud) to the upload key ending $($config.key.Substring($config.key.Length - 4))."
$admin = Read-Host 'Temporary management API key for this same environment'
if ($admin -notmatch '^\d+$' -or $admin -eq $config.key) { throw 'Use a separate key with folder management permission.' }
$secret = Read-Host 'Management API secret (hidden)' -AsSecureString
try {
    $credential = [PSCredential]::new($admin, $secret)
    $bytes = [Text.Encoding]::UTF8.GetBytes($admin + ':' + $credential.GetNetworkCredential().Password)
    $headers = @{Authorization = 'Basic ' + [Convert]::ToBase64String($bytes)}
    $folder = $null
    $cursor = ''
    do {
        $url = "$base/folders?max_results=100"
        if ($cursor) { $url += '&next_cursor=' + [uri]::EscapeDataString($cursor) }
        $page = Invoke-RestMethod -Uri $url -Headers $headers -MaximumRedirection 0
        $folder = $page.folders | Where-Object { $_.name -ceq 'amatak' } | Select-Object -First 1
        $cursor = $page.next_cursor
    } while (!$folder -and $cursor)
    if (!$folder.external_id) { throw 'Create a root folder named amatak (lowercase) in this environment, then retry.' }
    $id = [uri]::EscapeDataString($folder.external_id)
    $body = @{
        principal = @{type = 'apiKey'; id = $config.key}
        operation = 'add'
        roles = @('cld::role::folder::contributor')
    } | ConvertTo-Json -Depth 4
    $null = Invoke-RestMethod -Method Post -Uri "$base/folder_operations/invite/$id" -Headers $headers -Body $body -ContentType 'application/json' -MaximumRedirection 0
    Write-Host 'Contributor request accepted. Retry a product upload, then disable the temporary management key.'
} finally {
    if ($bytes) { [Array]::Clear($bytes, 0, $bytes.Length) }
    $headers = $credential = $null
    $secret.Dispose()
}
