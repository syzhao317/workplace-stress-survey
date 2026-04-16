Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$brandLogoPath = Join-Path $root "assets\brand\peixin-group.png"
$outputDir = $PSScriptRoot
$pngPath = Join-Path $outputDir "workplace-stress-poster.png"
$jpgPath = Join-Path $outputDir "workplace-stress-poster.jpg"

$width = 1242
$height = 2208

function New-RoundedPath {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $diameter = $Radius * 2
  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Fill-RoundedRect {
  param(
    [System.Drawing.Graphics]$Graphics,
    [System.Drawing.Brush]$Brush,
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-RoundedPath -X $X -Y $Y -Width $Width -Height $Height -Radius $Radius
  try {
    $Graphics.FillPath($Brush, $path)
  } finally {
    $path.Dispose()
  }
}

function Draw-RoundedRect {
  param(
    [System.Drawing.Graphics]$Graphics,
    [System.Drawing.Pen]$Pen,
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-RoundedPath -X $X -Y $Y -Width $Width -Height $Height -Radius $Radius
  try {
    $Graphics.DrawPath($Pen, $path)
  } finally {
    $path.Dispose()
  }
}

function Get-Font {
  param(
    [string[]]$Candidates,
    [float]$Size,
    [System.Drawing.FontStyle]$Style = [System.Drawing.FontStyle]::Regular
  )

  $installed = [System.Drawing.Text.InstalledFontCollection]::new().Families
  foreach ($candidate in $Candidates) {
    if ($installed.Name -contains $candidate) {
      return [System.Drawing.Font]::new($candidate, $Size, $Style, [System.Drawing.GraphicsUnit]::Pixel)
    }
  }
  return [System.Drawing.Font]::new("Microsoft YaHei UI", $Size, $Style, [System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-WrappedText {
  param(
    [System.Drawing.Graphics]$Graphics,
    [string]$Text,
    [System.Drawing.Font]$Font,
    [System.Drawing.Brush]$Brush,
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [System.Drawing.StringAlignment]$Alignment = [System.Drawing.StringAlignment]::Near
  )

  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = $Alignment
  $format.LineAlignment = [System.Drawing.StringAlignment]::Near
  $format.Trimming = [System.Drawing.StringTrimming]::EllipsisWord
  $Graphics.DrawString($Text, $Font, $Brush, [System.Drawing.RectangleF]::new($X, $Y, $Width, $Height), $format)
  $format.Dispose()
}

function Save-Jpeg {
  param(
    [System.Drawing.Bitmap]$Bitmap,
    [string]$Path,
    [long]$Quality = 92
  )

  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" } | Select-Object -First 1
  $encoder = [System.Drawing.Imaging.Encoder]::Quality
  $params = [System.Drawing.Imaging.EncoderParameters]::new(1)
  $params.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new($encoder, $Quality)
  try {
    $Bitmap.Save($Path, $codec, $params)
  } finally {
    $params.Dispose()
  }
}

[System.IO.Directory]::CreateDirectory($outputDir) | Out-Null

$bitmap = [System.Drawing.Bitmap]::new($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)

try {
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $bgBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, $width, $height),
    [System.Drawing.Color]::FromArgb(10, 31, 72),
    [System.Drawing.Color]::FromArgb(55, 102, 188),
    90
  )
  $graphics.FillRectangle($bgBrush, 0, 0, $width, $height)
  $bgBrush.Dispose()

  $glow1 = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(34, 255, 255, 255))
  $glow2 = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(28, 145, 193, 255))
  $glow3 = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(20, 255, 255, 255))
  $graphics.FillEllipse($glow1, -180, -130, 580, 580)
  $graphics.FillEllipse($glow2, 760, 170, 440, 440)
  $graphics.FillEllipse($glow3, 760, 1500, 420, 420)
  $glow1.Dispose()
  $glow2.Dispose()
  $glow3.Dispose()

  $gridPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(20, 255, 255, 255), 1)
  for ($i = 0; $i -lt 8; $i++) {
    $y = 220 + ($i * 170)
    $graphics.DrawLine($gridPen, 78, $y, 1164, $y)
  }
  $graphics.DrawLine($gridPen, 908, 150, 908, 2058)
  $graphics.DrawLine($gridPen, 1048, 150, 1048, 2058)
  $gridPen.Dispose()

  $logoShellBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(228, 255, 255, 255))
  $logoShellPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(32, 255, 255, 255), 1.4)
  Fill-RoundedRect -Graphics $graphics -Brush $logoShellBrush -X 74 -Y 72 -Width 760 -Height 154 -Radius 32
  Draw-RoundedRect -Graphics $graphics -Pen $logoShellPen -X 74 -Y 72 -Width 760 -Height 154 -Radius 32
  $logoShellBrush.Dispose()
  $logoShellPen.Dispose()

  if (Test-Path $brandLogoPath) {
    $logo = [System.Drawing.Image]::FromFile($brandLogoPath)
    try {
      $graphics.DrawImage($logo, [System.Drawing.Rectangle]::new(110, 98, 648, 108))
    } finally {
      $logo.Dispose()
    }
  }

  $heroBandBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(16, 255, 255, 255))
  Fill-RoundedRect -Graphics $graphics -Brush $heroBandBrush -X 74 -Y 286 -Width 1094 -Height 494 -Radius 42
  $heroBandBrush.Dispose()

  $titleFont = Get-Font -Candidates @("STZhongsong", "SimSun", "Microsoft YaHei UI") -Size 102 -Style Bold
  $heroBodyFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 32 -Style Regular
  $eyebrowFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 24 -Style Bold
  $sectionTitleFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 26 -Style Bold
  $cardTitleFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 34 -Style Bold
  $cardBodyFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 24 -Style Regular
  $ctaTitleFont = Get-Font -Candidates @("STZhongsong", "SimSun", "Microsoft YaHei UI") -Size 60 -Style Bold
  $ctaBodyFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 28 -Style Regular
  $smallFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 22 -Style Regular
  $chipFont = Get-Font -Candidates @("Microsoft YaHei UI", "Microsoft YaHei") -Size 22 -Style Bold
  $englishFont = Get-Font -Candidates @("Georgia", "Times New Roman", "Microsoft YaHei UI") -Size 28 -Style Italic
  $numberFont = Get-Font -Candidates @("Georgia", "Times New Roman", "Microsoft YaHei UI") -Size 58 -Style Bold

  $whiteBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
  $inkBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(12, 32, 72))
  $mutedBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(94, 118, 156))
  $blueBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(33, 76, 156))
  $lightBlueBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(126, 164, 230))
  $softBlueBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(236, 243, 255))
  $goldBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(203, 173, 118))

  $graphics.DrawString("Workplace Stress Assessment", $eyebrowFont, $lightBlueBrush, 78, 276)
  Draw-WrappedText -Graphics $graphics -Text "职场压力测评" -Font $titleFont -Brush $whiteBrush -X 78 -Y 334 -Width 760 -Height 240
  Draw-WrappedText -Graphics $graphics -Text "更快识别压力负荷，更清晰理解身心状态，更及时获得专属反馈。" -Font $heroBodyFont -Brush $whiteBrush -X 82 -Y 566 -Width 640 -Height 120
  $graphics.DrawString("Professional Assessment  |  Private Feedback", $englishFont, $goldBrush, 82, 704)

  $accentPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(170, 215, 232, 255), 4)
  $graphics.DrawEllipse($accentPen, 840, 354, 242, 242)
  $graphics.DrawArc($accentPen, 794, 316, 340, 340, 220, 190)
  $graphics.DrawLine($accentPen, 848, 584, 1082, 584)
  $graphics.DrawLine($accentPen, 848, 620, 1026, 620)
  $accentPen.Dispose()

  $graphics.DrawString("核心优势", $sectionTitleFont, $whiteBrush, 82, 862)

  $cards = @(
    @{
      Number = "01"
      Title = "权威专业"
      Body = "参考常用职场压力量表与常模区间，从压力感知、身心状态与核心压力来源三个层面进行分析。"
    },
    @{
      Number = "02"
      Title = "即时反馈"
      Body = "完成作答后自动生成专属分析报告，并提供更贴近当前状态的压力观察与减压建议。"
    },
    @{
      Number = "03"
      Title = "隐私保障"
      Body = "支持匿名作答，仅用于个人压力评估与自我观察，相关数据严格保密。"
    }
  )

  $cardX = 82
  $cardY = 920
  $cardW = 1078
  $cardH = 196
  $cardGap = 28

  for ($i = 0; $i -lt $cards.Count; $i++) {
    $y = $cardY + ($cardH + $cardGap) * $i
    $cardBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(238, 255, 255, 255))
    $cardPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(40, 188, 214, 255), 1.2)
    Fill-RoundedRect -Graphics $graphics -Brush $cardBrush -X $cardX -Y $y -Width $cardW -Height $cardH -Radius 30
    Draw-RoundedRect -Graphics $graphics -Pen $cardPen -X $cardX -Y $y -Width $cardW -Height $cardH -Radius 30
    $cardBrush.Dispose()
    $cardPen.Dispose()

    $numberBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(36, 57, 111, 201))
    $tagBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(225, 240, 248, 255))
    Fill-RoundedRect -Graphics $graphics -Brush $tagBrush -X ($cardX + 24) -Y ($y + 22) -Width 118 -Height 54 -Radius 18
    $graphics.DrawString($cards[$i].Number, $numberFont, $numberBrush, $cardX + 42, $y + 12)
    $graphics.DrawString($cards[$i].Title, $cardTitleFont, $inkBrush, $cardX + 176, $y + 30)
    Draw-WrappedText -Graphics $graphics -Text $cards[$i].Body -Font $cardBodyFont -Brush $mutedBrush -X ($cardX + 178) -Y ($y + 86) -Width 842 -Height 90
    $numberBrush.Dispose()
    $tagBrush.Dispose()
  }

  $chipY = 1590
  $chips = @("科学测评", "自动生成报告", "匿名作答", "适配手机端")
  $chipX = 82
  foreach ($chip in $chips) {
    $size = $graphics.MeasureString($chip, $chipFont)
    $chipW = [Math]::Ceiling($size.Width) + 44
    $chipBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(28, 255, 255, 255))
    $chipPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(55, 206, 227, 255), 1.2)
    Fill-RoundedRect -Graphics $graphics -Brush $chipBrush -X $chipX -Y $chipY -Width $chipW -Height 54 -Radius 27
    Draw-RoundedRect -Graphics $graphics -Pen $chipPen -X $chipX -Y $chipY -Width $chipW -Height 54 -Radius 27
    $graphics.DrawString($chip, $chipFont, $whiteBrush, $chipX + 22, $chipY + 13)
    $chipBrush.Dispose()
    $chipPen.Dispose()
    $chipX += $chipW + 16
  }

  $ctaPanelBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(244, 255, 255, 255))
  $ctaPanelPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(44, 176, 208, 255), 1.4)
  Fill-RoundedRect -Graphics $graphics -Brush $ctaPanelBrush -X 82 -Y 1690 -Width 1078 -Height 404 -Radius 38
  Draw-RoundedRect -Graphics $graphics -Pen $ctaPanelPen -X 82 -Y 1690 -Width 1078 -Height 404 -Radius 38
  $ctaPanelBrush.Dispose()
  $ctaPanelPen.Dispose()

  Draw-WrappedText -Graphics $graphics -Text "扫码体验`r`n手机版测评" -Font $ctaTitleFont -Brush $inkBrush -X 128 -Y 1750 -Width 510 -Height 164
  Draw-WrappedText -Graphics $graphics -Text "面向企业员工的压力识别与状态观察工具。当前海报已预留正式二维码位置，后续仅需替换真实二维码即可继续传播与展示。" -Font $ctaBodyFont -Brush $mutedBrush -X 130 -Y 1908 -Width 510 -Height 118
  $graphics.DrawString("二维码待替换", $sectionTitleFont, $blueBrush, 130, 2032)

  $qrX = 792
  $qrY = 1772
  $qrSize = 236
  $qrBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
  $qrPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(70, 38, 84, 168), 2.6)
  Fill-RoundedRect -Graphics $graphics -Brush $qrBrush -X $qrX -Y $qrY -Width $qrSize -Height $qrSize -Radius 26
  Draw-RoundedRect -Graphics $graphics -Pen $qrPen -X $qrX -Y $qrY -Width $qrSize -Height $qrSize -Radius 26
  $qrBrush.Dispose()
  $qrPen.Dispose()

  $cornerPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(110, 38, 84, 168), 6)
  $cornerLen = 34
  $pad = 22
  $graphics.DrawLine($cornerPen, $qrX + $pad, $qrY + $pad, $qrX + $pad + $cornerLen, $qrY + $pad)
  $graphics.DrawLine($cornerPen, $qrX + $pad, $qrY + $pad, $qrX + $pad, $qrY + $pad + $cornerLen)
  $graphics.DrawLine($cornerPen, $qrX + $qrSize - $pad, $qrY + $pad, $qrX + $qrSize - $pad - $cornerLen, $qrY + $pad)
  $graphics.DrawLine($cornerPen, $qrX + $qrSize - $pad, $qrY + $pad, $qrX + $qrSize - $pad, $qrY + $pad + $cornerLen)
  $graphics.DrawLine($cornerPen, $qrX + $pad, $qrY + $qrSize - $pad, $qrX + $pad + $cornerLen, $qrY + $qrSize - $pad)
  $graphics.DrawLine($cornerPen, $qrX + $pad, $qrY + $qrSize - $pad, $qrX + $pad, $qrY + $qrSize - $pad - $cornerLen)
  $graphics.DrawLine($cornerPen, $qrX + $qrSize - $pad, $qrY + $qrSize - $pad, $qrX + $qrSize - $pad - $cornerLen, $qrY + $qrSize - $pad)
  $graphics.DrawLine($cornerPen, $qrX + $qrSize - $pad, $qrY + $qrSize - $pad, $qrX + $qrSize - $pad, $qrY + $qrSize - $pad - $cornerLen)
  $cornerPen.Dispose()

  $safeGridPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(20, 38, 84, 168), 1)
  $safeGridPen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
  for ($i = 1; $i -lt 4; $i++) {
    $offset = [Math]::Round($qrSize / 4 * $i)
    $graphics.DrawLine($safeGridPen, $qrX + 26, $qrY + $offset, $qrX + $qrSize - 26, $qrY + $offset)
    $graphics.DrawLine($safeGridPen, $qrX + $offset, $qrY + 26, $qrX + $offset, $qrY + $qrSize - 26)
  }
  $safeGridPen.Dispose()

  Draw-WrappedText -Graphics $graphics -Text "正式二维码预留位" -Font $smallFont -Brush $mutedBrush -X ($qrX - 10) -Y 2028 -Width 260 -Height 36 -Alignment Center

  $footerBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(225, 236, 245, 255))
  Draw-WrappedText -Graphics $graphics -Text "结果仅用于测评展示与自我观察，不能替代专业心理诊断。" -Font $smallFont -Brush $footerBrush -X 82 -Y 2142 -Width 900 -Height 40
  $graphics.DrawString("Workplace Stress Assessment", $smallFont, $footerBrush, 920, 2142)
  $footerBrush.Dispose()

  $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
  Save-Jpeg -Bitmap $bitmap -Path $jpgPath -Quality 92
}
finally {
  foreach ($resource in @(
      $titleFont,
      $heroBodyFont,
      $eyebrowFont,
      $sectionTitleFont,
      $cardTitleFont,
      $cardBodyFont,
      $ctaTitleFont,
      $ctaBodyFont,
      $smallFont,
      $chipFont,
      $englishFont,
      $numberFont,
      $whiteBrush,
      $inkBrush,
      $mutedBrush,
      $blueBrush,
      $lightBlueBrush,
      $softBlueBrush,
      $goldBrush,
      $graphics,
      $bitmap
    )) {
    if ($null -ne $resource) {
      $resource.Dispose()
    }
  }
}

Write-Output "Generated:"
Write-Output $pngPath
Write-Output $jpgPath

