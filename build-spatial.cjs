// Rebuild the optional offline 3D view from software-office with
// npm install --no-save --package-lock=false three@0.160.0 esbuild@0.28.2 tailwindcss@3.4.17
// node build-spatial.cjs
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const source = fs.readFileSync('index.html', 'utf8') + fs.readFileSync('room.js', 'utf8');
const names = [...new Set(Array.from(source.matchAll(/THREE\.(\w+)/g), (m) => m[1]))];
require('esbuild').buildSync({
    stdin: {
        resolveDir: process.cwd(),
        contents: `
        import { ${names} } from "three";
        export const THREE = { ${names} };
        export { OrbitControls } from "three/addons/controls/OrbitControls.js";
        export { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
    `,
    },
    nodePaths: require.resolve.paths('three'),
    globalName: 'OfficeScene',
    bundle: true,
    minify: true,
    outfile: 'assets/scene.js',
});
execFileSync(
    process.execPath,
    [
        require.resolve('tailwindcss/lib/cli.js'),
        '--content',
        './index.html,./catalog.js',
        '--minify',
        '-o',
        'assets/spatial.css',
    ],
    {
        input: '@tailwind base; @tailwind components; @tailwind utilities;',
        stdio: ['pipe', 'inherit', 'inherit'],
    },
);
// Normalize trailing whitespace in the bundled GLSL shader sources.
const scenePath = 'assets/scene.js';
fs.writeFileSync(scenePath, fs.readFileSync(scenePath, 'utf8').replace(/[ \t]+$/gm, ''));
