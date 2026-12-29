import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const outWorldsDir = path.resolve(rootDir, 'dist', 'worlds')

const WORLD_SLUGS = [
  'blue-medina-road',
  'coastal-house',
  'island-world',
  'palm-village-maze',
  'santorini-sea-maze',
  'sunlit-adobe-maze',
  'maple-valley-city',
  'sky-biplane-village',
  'cobalt-poppy-meadow',
  'starlit-dither-tree',
  'cosmic-whale-reef',
  'galactic-solar-helix',
  'nostalgic-past-hallway',
  'golden-gothic-library',
  'night-garden-lamp',
  'crane-and-plum-lamp',
  'painted-floral-kitchen',
  'ruby-salon-lamp',
  'dragon-boat-river',
  'miniature-parlour',
]

const forceRebuild = process.argv.includes('--rebuild')

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

console.log('\n✦ [MadeWith-ThreeJS] Bundling interactive 3D worlds for production...\n')

let bundledCount = 0

for (const slug of WORLD_SLUGS) {
  const projectDir = path.resolve(rootDir, slug)
  if (!fs.existsSync(path.join(projectDir, 'package.json'))) {
    console.warn(`  ⚠ Skipping "${slug}" (directory or package.json not found)`)
    continue
  }

  // Ensure sub-project dependencies are installed on fresh VPS clones
  if (!fs.existsSync(path.join(projectDir, 'node_modules'))) {
    console.log(`  ↓ Installing dependencies for "${slug}"...`)
    execSync('npm install --no-audit --no-fund', { cwd: projectDir, stdio: 'inherit' })
  }

  const projectDistDir = path.resolve(projectDir, 'dist')

  if (forceRebuild || !fs.existsSync(path.join(projectDistDir, 'index.html'))) {
    console.log(`  ↻ Building sub-project "${slug}"...`)
    execSync('npm run build', { cwd: projectDir, stdio: 'inherit' })
  }

  if (!fs.existsSync(projectDistDir)) {
    console.error(`  ✖ Missing dist folder for ${slug}`)
    process.exit(1)
  }

  const targetDir = path.resolve(outWorldsDir, slug)
  copyDirRecursive(projectDistDir, targetDir)

  // Rewrite root-relative asset paths in dist/worlds/<slug>/index.html so it works at /worlds/<slug>/
  const indexHtmlPath = path.join(targetDir, 'index.html')
  if (fs.existsSync(indexHtmlPath)) {
    let html = fs.readFileSync(indexHtmlPath, 'utf-8')
    html = html
      .replace(/(src|href)="\/assets\//g, '$1="./assets/')
      .replace(/(src|href)="\/favicon\./g, '$1="./favicon.')
      .replace(/(src|href)="\/icons\./g, '$1="./icons.')
    fs.writeFileSync(indexHtmlPath, html, 'utf-8')
  }

  bundledCount++
  console.log(`  ✔ Bundled /worlds/${slug}/`)
}

console.log(`\n✦ ${bundledCount} Three.js worlds successfully bundled into dist/worlds/!\n`)
