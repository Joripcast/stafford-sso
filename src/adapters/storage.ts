import fs from 'node:fs/promises';
import path from 'node:path';

export interface StorageHealth {
  ok: boolean;
  provider: 'LOCAL' | 'SHAREPOINT';
  details: string;
}

export interface StorageAdapter {
  provider: 'LOCAL' | 'SHAREPOINT';
  writeReport(filename: string, content: Buffer | string): Promise<{ path: string }>;
  healthCheck(): Promise<StorageHealth>;
}

export class LocalStorageAdapter implements StorageAdapter {
  provider = 'LOCAL' as const;
  private rootDir: string;

  constructor(rootDir = process.env.STORAGE_ROOT || './storage') {
    this.rootDir = path.resolve(rootDir);
  }

  async writeReport(filename: string, content: Buffer | string) {
    const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = path.join(this.rootDir, 'audit-reports');
    await fs.mkdir(dir, { recursive: true });
    const fullPath = path.join(dir, safeName);
    await fs.writeFile(fullPath, content);
    return { path: fullPath };
  }

  async healthCheck(): Promise<StorageHealth> {
    try {
      await fs.mkdir(this.rootDir, { recursive: true });
      return {
        ok: true,
        provider: 'LOCAL',
        details: `LocalStorageAdapter ready at ${this.rootDir}`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'LOCAL',
        details: err instanceof Error ? err.message : 'Storage unavailable',
      };
    }
  }
}

export class SharePointStorageAdapter implements StorageAdapter {
  provider = 'SHAREPOINT' as const;

  async writeReport(filename: string) {
    const siteId = process.env.SHAREPOINT_SITE_ID || 'unconfigured';
    return { path: `sharepoint://${siteId}/STAFFORD/${path.basename(filename)}` };
  }

  async healthCheck(): Promise<StorageHealth> {
    const configured = Boolean(
      process.env.SHAREPOINT_SITE_ID && process.env.AZURE_CLIENT_ID
    );
    return {
      ok: configured,
      provider: 'SHAREPOINT',
      details: configured
        ? 'SharePoint Graph adapter configured'
        : 'SharePoint credentials not configured',
    };
  }
}

export function getStorageAdapter(): StorageAdapter {
  return process.env.STORAGE_PROVIDER === 'SHAREPOINT'
    ? new SharePointStorageAdapter()
    : new LocalStorageAdapter();
}
