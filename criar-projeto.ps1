[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$Nome,

    [string]$Descricao,
    [string]$PacoteJava,
    [string]$GrupoMaven,
    [string]$Destino,
    [string]$Repositorio,
    [ValidateSet('FullStack', 'Monolito')]
    [string]$Variante = 'FullStack',
    [switch]$NaoInterativo
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function ConvertTo-Slug([string]$Value) {
    $normalized = $Value.Normalize([Text.NormalizationForm]::FormD)
    $withoutAccents = -join ($normalized.ToCharArray() | Where-Object {
        [Globalization.CharUnicodeInfo]::GetUnicodeCategory($_) -ne
        [Globalization.UnicodeCategory]::NonSpacingMark
    })
    return (($withoutAccents -creplace '([a-z0-9])([A-Z])', '$1-$2').ToLowerInvariant() `
        -replace '[^a-z0-9]+', '-' -replace '^-|-$', '')
}

function ConvertTo-PascalCase([string]$Value) {
    $parts = (ConvertTo-Slug $Value) -split '-'
    return -join ($parts | ForEach-Object {
        if ($_.Length -eq 0) { return }
        $_.Substring(0, 1).ToUpperInvariant() + $_.Substring(1)
    })
}

function Read-Required([string]$Prompt, [string]$CurrentValue) {
    if (-not [string]::IsNullOrWhiteSpace($CurrentValue)) { return $CurrentValue.Trim() }
    if ($NaoInterativo) { throw "O parametro obrigatorio '$Prompt' nao foi informado." }
    do { $answer = Read-Host $Prompt } while ([string]::IsNullOrWhiteSpace($answer))
    return $answer.Trim()
}

function Copy-TemplateDirectory([string]$Source, [string]$Destination, [string[]]$ExcludedDirectories) {
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    foreach ($item in Get-ChildItem -LiteralPath $Source -Force) {
        if ($item.PSIsContainer) {
            if ($ExcludedDirectories -notcontains $item.Name) {
                Copy-TemplateDirectory $item.FullName (Join-Path $Destination $item.Name) $ExcludedDirectories
            }
        } elseif ($item.Name -ne 'next-env.d.ts' -and
                  $item.Extension -notin @('.log', '.tsbuildinfo') -and
                  ($item.Name -notlike '.env*' -or $item.Name -eq '.env.example')) {
            Copy-Item -LiteralPath $item.FullName -Destination (Join-Path $Destination $item.Name)
        }
    }
}

if (-not $PSBoundParameters.ContainsKey('Variante') -and -not $NaoInterativo) {
    do {
        $choice = Read-Host 'Variante (1 = Spring Boot + Next.js, 2 = Monolito Next.js) [1]'
    } until ($choice -in @('', '1', '2'))
    if ($choice -eq '2') { $Variante = 'Monolito' }
}
$monolito = $Variante -eq 'Monolito'
$Nome = Read-Required 'Nome do projeto' $Nome
if ([string]::IsNullOrWhiteSpace($Descricao)) {
    if ($NaoInterativo) { $Descricao = "Aplicacao $Nome" }
    else {
        $Descricao = Read-Host 'Descricao do projeto'
        if ([string]::IsNullOrWhiteSpace($Descricao)) { $Descricao = "Aplicacao $Nome" }
    }
}

$slug = ConvertTo-Slug $Nome
if ([string]::IsNullOrWhiteSpace($slug)) { throw 'O nome precisa conter letras ou numeros.' }

if (-not $monolito) {
    $className = ConvertTo-PascalCase $Nome
    if ($className[0] -match '[0-9]') { $className = "App$className" }
    $applicationClass = "${className}Application"

    if ([string]::IsNullOrWhiteSpace($PacoteJava)) {
        $packageSuffix = $className.Substring(0, 1).ToLowerInvariant() + $className.Substring(1)
        $PacoteJava = "br.com.digidatasistemas.$packageSuffix"
    }
    if ($PacoteJava -notmatch '^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)+$') {
        throw "Pacote Java invalido: '$PacoteJava'. Exemplo: br.com.empresa.meuprojeto"
    }
    if ([string]::IsNullOrWhiteSpace($GrupoMaven)) {
        $packageParts = $PacoteJava -split '\.'
        $GrupoMaven = ($packageParts[0..($packageParts.Length - 2)] -join '.')
    }
    if ($GrupoMaven -notmatch '^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)+$') {
        throw "Grupo Maven invalido: '$GrupoMaven'. Exemplo: br.com.empresa"
    }
}

$templateRoot = $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($Destino)) {
    $Destino = Join-Path (Split-Path $templateRoot -Parent) $slug
}
$targetRoot = [IO.Path]::GetFullPath($Destino)
$templateFullPath = [IO.Path]::GetFullPath($templateRoot)
if ($targetRoot -eq $templateFullPath -or $targetRoot.StartsWith($templateFullPath + [IO.Path]::DirectorySeparatorChar)) {
    throw 'O destino deve ficar fora da pasta do starter pack.'
}
if (Test-Path -LiteralPath $targetRoot) {
    throw "O destino ja existe: $targetRoot"
}

New-Item -ItemType Directory -Path $targetRoot | Out-Null
try {
    $excludedDirectories = @('node_modules', '.next', 'target', 'dist', 'build', '.git', 'coverage', 'playwright-report', 'test-results', 'blob-report', '.cache', 'artifacts', '.turbo', '.vercel', 'out')
    if ($monolito) {
        Copy-TemplateDirectory (Join-Path $templateRoot 'monolito') $targetRoot $excludedDirectories
    } else {
        foreach ($folder in @('backend', 'frontend')) {
            Copy-TemplateDirectory (Join-Path $templateRoot $folder) (Join-Path $targetRoot $folder) $excludedDirectories
        }
        Copy-Item -LiteralPath (Join-Path $templateRoot 'AGENTS.md') -Destination (Join-Path $targetRoot 'AGENTS.md')
        Copy-TemplateDirectory (Join-Path $templateRoot 'docs') (Join-Path $targetRoot 'docs') $excludedDirectories
        $agentFile = Join-Path $targetRoot 'AGENTS.md'
        $agentContent = [IO.File]::ReadAllText($agentFile)
        $agentContent = $agentContent.Replace(
            '- Este template oferece um monólito Next.js em `monolito/` e uma variante full stack: `backend/` usa Spring Boot e `frontend/` usa Next.js.',
            '- Este é um projeto full stack: `backend/` usa Spring Boot e `frontend/` usa Next.js.')
        $agentContent = $agentContent.Replace(
            '- A raiz, o backend e o frontend têm históricos e remotos Git próprios. A raiz registra os commits dos dois repositórios como gitlinks. O monólito é versionado na raiz.',
            '- O gerador não inicializa Git. Confira como os repositórios foram organizados antes de fazer commit ou push.')
        $agentContent = $agentContent.Replace(
            '- Use `criar-projeto.ps1` como referência para mudanças no gerador. Preserve a possibilidade de renomear o projeto, o pacote Java e a identidade das aplicações.',
            '- A identidade da aplicação está nos arquivos de configuração e nos READMEs de cada projeto.')
        [IO.File]::WriteAllText($agentFile, $agentContent, [Text.UTF8Encoding]::new($false))
    }

    $replacements = [ordered]@{}
    if (-not $monolito) {
        $replacements['br.com.digidatasistemas.starterPackage'] = $PacoteJava
        $replacements['<groupId>com.digidata</groupId>'] = "<groupId>$GrupoMaven</groupId>"
        $replacements['StarterPackageApplication'] = $applicationClass
    }
    $schema = $slug -replace '-', '_'
    if ($monolito -and $schema.Length -gt 63) { $schema = $schema.Substring(0, 63) }
    $identity = [ordered]@{
        'Starter Package API' = "$Nome API"
        'Starter Package App' = "$Nome App"
        'Starter Package' = $Nome
        'starter_package' = $schema
        'starter-package' = $slug
        'Tamplete para novos projetos' = $Descricao
        'API REST para autenticação e gerenciamento de usuários, perfis, recursos e permissões.' = $Descricao
    }
    foreach ($entry in $identity.GetEnumerator()) {
        $replacements[$entry.Key] = $entry.Value
    }
    if (-not [string]::IsNullOrWhiteSpace($Repositorio) -and -not $monolito) {
        # A troca generica de "starter-package" ocorre antes destas entradas.
        $replacements["https://github.com/wagnerlemos94/$slug-api"] = $Repositorio.TrimEnd('/') + '-api'
        $replacements["https://github.com/wagnerlemos94/$slug-app"] = $Repositorio.TrimEnd('/') + '-app'
    }

    $textExtensions = @('.java', '.xml', '.yml', '.yaml', '.json', '.md', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.env', '.properties', '.sql', '.txt', '.example')
    Get-ChildItem -LiteralPath $targetRoot -File -Recurse -Force | Where-Object {
        $textExtensions -contains $_.Extension.ToLowerInvariant() -or $_.Name -in @('Dockerfile', 'mvnw', 'mvnw.cmd')
    } | ForEach-Object {
        $content = [IO.File]::ReadAllText($_.FullName)
        $updated = $content
        foreach ($entry in $replacements.GetEnumerator()) {
            $updated = $updated.Replace([string]$entry.Key, [string]$entry.Value)
        }
        if ($updated -ne $content) {
            [IO.File]::WriteAllText($_.FullName, $updated, [Text.UTF8Encoding]::new($false))
        }
    }

    # Personaliza a aplicação sem perder a marca de referência do starter.
    $appDirectory = if ($monolito) { $targetRoot } else { Join-Path $targetRoot 'frontend' }
    $appConfigPath = Join-Path $appDirectory 'src/config/appConfig.ts'
    $appConfigContent = [IO.File]::ReadAllText($appConfigPath)
    $projectNameJson = ConvertTo-Json -InputObject $Nome -Compress
    $projectDescriptionJson = ConvertTo-Json -InputObject $Descricao -Compress
    $appConfigContent = $appConfigContent.Replace('nomeSistema: "Lemos Integra"', "nomeSistema: $projectNameJson")
    $appConfigContent = $appConfigContent.Replace('nomeAbreviado: "Lemos"', "nomeAbreviado: $projectNameJson")
    $appConfigContent = $appConfigContent.Replace('description: "Soluções em Sistemas"', "description: $projectDescriptionJson")
    [IO.File]::WriteAllText($appConfigPath, $appConfigContent, [Text.UTF8Encoding]::new($false))

    if ($monolito) {
        $readmePath = Join-Path $targetRoot 'README.md'
        $readme = [IO.File]::ReadAllText($readmePath)
        $readme = $readme -creplace '\A[^\r\n]*', { "# $Nome`n`n$Descricao" }
        [IO.File]::WriteAllText($readmePath, $readme, [Text.UTF8Encoding]::new($false))
        Write-Host "Projeto monolito criado em: $targetRoot" -ForegroundColor Green
        return
    }

    $oldMainPackage = Join-Path $targetRoot 'backend/src/main/java/br/com/digidatasistemas/starterPackage'
    $oldTestPackage = Join-Path $targetRoot 'backend/src/test/java/br/com/digidatasistemas/starterPackage'
    $packagePath = $PacoteJava -replace '\.', [IO.Path]::DirectorySeparatorChar
    $newMainPackage = Join-Path $targetRoot "backend/src/main/java/$packagePath"
    $newTestPackage = Join-Path $targetRoot "backend/src/test/java/$packagePath"

    New-Item -ItemType Directory -Path (Split-Path $newMainPackage -Parent) -Force | Out-Null
    New-Item -ItemType Directory -Path (Split-Path $newTestPackage -Parent) -Force | Out-Null
    Move-Item -LiteralPath $oldMainPackage -Destination $newMainPackage
    Move-Item -LiteralPath $oldTestPackage -Destination $newTestPackage

    Rename-Item -LiteralPath (Join-Path $newMainPackage 'StarterPackageApplication.java') -NewName "$applicationClass.java"
    $testFile = Get-Item -LiteralPath (Join-Path $newTestPackage 'StarterPackageApplicationTests.java') -ErrorAction SilentlyContinue
    if ($testFile) {
        $testClass = "${applicationClass}Tests"
        $testContent = [IO.File]::ReadAllText($testFile.FullName)
        [IO.File]::WriteAllText($testFile.FullName, $testContent, [Text.UTF8Encoding]::new($false))
        Rename-Item -LiteralPath $testFile.FullName -NewName "$testClass.java"
    }

    $readme = @(
        "# $Nome"
        ''
        $Descricao
        ''
        'Projeto full stack criado a partir do starter pack, com:'
        ''
        '- `backend/`: Java 21, Spring Boot, PostgreSQL, Flyway e JWT.'
        '- `frontend/`: Next.js, React, TypeScript e Material UI.'
        ''
        '## Executar'
        ''
        'Consulte [backend/README.md](backend/README.md) e [frontend/README.md](frontend/README.md) para configuracao e comandos de cada aplicacao.'
        ''
        '## Desenvolvimento'
        ''
        'As instruções estão nos arquivos AGENTS.md da raiz, backend e frontend. Consulte [padrões reutilizáveis](docs/padroes-reutilizaveis.md) para decisões de arquitetura e integração.'
        ''
        '## Identificadores'
        ''
        "- Projeto/pacote: ``$slug``"
        "- Pacote Java: ``$PacoteJava``"
        "- Grupo Maven: ``$GrupoMaven``"
        "- Classe principal: ``$applicationClass``"
        "- Banco sugerido: ``$($slug -replace '-', '_')``"
    ) -join [Environment]::NewLine
    [IO.File]::WriteAllText((Join-Path $targetRoot 'README.md'), $readme, [Text.UTF8Encoding]::new($false))

    Write-Host ''
    Write-Host 'Projeto criado com sucesso:' -ForegroundColor Green
    Write-Host "  Pasta:         $targetRoot"
    Write-Host "  Identificador: $slug"
    Write-Host "  Pacote Java:   $PacoteJava"
    Write-Host "  Classe Java:   $applicationClass"
} catch {
    if (Test-Path -LiteralPath $targetRoot) {
        Remove-Item -LiteralPath $targetRoot -Recurse -Force
    }
    throw
}
