import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function toKebabCase(str) {
  if (!str) return '';
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase()
    .replace(/^-+|-+$/g, '');
}

export function toPascalCase(str) {
  if (!str) return '';
  return str
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function toTitleCase(str) {
  if (!str) return '';
  return str
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function toReverseDomain(domain) {
  const cleaned = String(domain || 'example.com')
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/^\.+|\.+$/g, '')
    .toLowerCase();
  const parts = cleaned.split('.').filter(Boolean);
  return parts.length > 1 ? parts.reverse().join('.') : (parts[0] || 'com.example');
}

export function replacePlaceholders(content, vars) {
  const domain = String(vars.domain || 'example.com')
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/^\.+|\.+$/g, '')
    .toLowerCase() || 'example.com';
  const packagePrefix = vars.packagePrefix || toReverseDomain(domain);
  let result = content;
  const replacements = {
    '{{APP_NAME}}': vars.appName,
    '{{APP_NAME_PASCAL}}': vars.appNamePascal,
    '{{APP_NAME_DISPLAY}}': vars.displayName || vars.appNamePascal,
    '{{APP_DESCRIPTION}}': vars.description || `${vars.displayName || vars.appNamePascal} real-time application with AI agent workflow and cloud backend.`,
    '{{DOMAIN}}': domain,
    '{{PACKAGE_PREFIX}}': packagePrefix,
    '<AppName>': vars.appNamePascal,
    '<app>': vars.appName,
    '${APP_NAME}': vars.appName,
    '${APP_NAME_PASCAL}': vars.appNamePascal,
  };

  for (const [key, val] of Object.entries(replacements)) {
    result = result.split(key).join(val);
  }
  return result;
}

export function copyDirectory(srcDir, destDir, transformContent = null, includeFile = () => true) {
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (!includeFile(srcPath)) continue;

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath, transformContent, includeFile);
    } else if (entry.isFile()) {
      const stat = fs.statSync(srcPath);
      // Check if text file to transform
      const isText = /\.(md|json|toml|py|sh|ps1|txt|yaml|yml|html|gitignore|gitattributes|cjs|mjs|js|cs)$/i.test(entry.name);
      if (isText && transformContent) {
        const raw = fs.readFileSync(srcPath, 'utf8');
        let transformed = transformContent(raw);
        // Normalize line endings to LF on macOS and Linux (preserve CRLF only for Windows batch files)
        if (!/\.(cmd|bat)$/i.test(entry.name)) {
          transformed = transformed.replace(/\r\n/g, '\n');
        }
        fs.writeFileSync(destPath, transformed, 'utf8');
      } else {
        fs.copyFileSync(srcPath, destPath);
      }

      // Preserve file executable permissions across both Mac and Windows
      try {
        fs.chmodSync(destPath, stat.mode);
      } catch (_) {}
    }
  }
}

export function runGit(args, cwd) {
  try {
    const out = execFileSync('git', args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      encoding: 'utf8',
    });
    return { success: true, output: out.trim() };
  } catch (err) {
    return { success: false, error: err.stderr?.trim() || err.message };
  }
}
