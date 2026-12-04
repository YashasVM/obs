[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

$asStreamMethod = ([System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsStream' -and $_.GetParameters().Count -eq 1
})[0]

function Await-WinRt($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null

$mgr = Await-WinRt ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

$sha256 = [System.Security.Cryptography.SHA256]::Create()
$lastArtHash = ''

while ($true) {
  try {
    $chosenSession = $null
    $chosenInfo = $null
    $chosenMedia = $null

    $current = $mgr.GetCurrentSession()
    $sessions = @()
    if ($null -ne $current) { $sessions += $current }
    foreach ($s in $mgr.GetSessions()) {
      if ($null -eq $current -or $s.SourceAppUserModelId -ne $current.SourceAppUserModelId) {
        $sessions += $s
      }
    }

    foreach ($s in $sessions) {
      try {
        $info = $s.GetPlaybackInfo()
        $status = $info.PlaybackStatus.ToString()
        $media = Await-WinRt ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
        if ([string]::IsNullOrWhiteSpace($media.Title)) { continue }
        if ($status -eq 'Playing') {
          $chosenSession = $s
          $chosenInfo = $info
          $chosenMedia = $media
          break
        }
        if ($null -eq $chosenSession) {
          $chosenSession = $s
          $chosenInfo = $info
          $chosenMedia = $media
        }
      } catch {}
    }

    if ($null -eq $chosenMedia) {
      $lastArtHash = ''
      [Console]::Out.WriteLine('null')
      [Console]::Out.Flush()
    } else {
      $status = $chosenInfo.PlaybackStatus.ToString()
      $title = [string]$chosenMedia.Title
      $artist = [string]$chosenMedia.Artist
      $artChanged = $false
      $artBase64 = $null
      $hasArt = $false

      if ($null -ne $chosenMedia.Thumbnail) {
        try {
          $stream = Await-WinRt ($chosenMedia.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
          $netStream = $asStreamMethod.Invoke($null, @($stream))
          $ms = New-Object System.IO.MemoryStream
          $netStream.CopyTo($ms)
          $bytes = $ms.ToArray()
          $ms.Dispose()
          $netStream.Dispose()
          if ($bytes.Length -gt 0) {
            $hasArt = $true
            $hash = [Convert]::ToBase64String($sha256.ComputeHash($bytes))
            if ($hash -ne $lastArtHash) {
              $lastArtHash = $hash
              $artChanged = $true
              $artBase64 = [Convert]::ToBase64String($bytes)
            }
          }
        } catch {}
      }

      if (-not $hasArt -and $lastArtHash -ne '') {
        $lastArtHash = ''
        $artChanged = $true
      }

      $payload = [ordered]@{
        status     = $status
        title      = $title
        artist     = $artist
        artChanged = $artChanged
        hasArt     = $hasArt
      }
      if ($artChanged -and $null -ne $artBase64) {
        $payload.artBase64 = $artBase64
      }
      $json = $payload | ConvertTo-Json -Compress
      [Console]::Out.WriteLine($json)
      [Console]::Out.Flush()
    }
  } catch {
    [Console]::Out.WriteLine('null')
    [Console]::Out.Flush()
  }

  Start-Sleep -Milliseconds 1500
}
