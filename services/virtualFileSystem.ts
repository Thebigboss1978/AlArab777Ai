import { FileSystemNode } from '../types';

// Initial Virtual File System State
const INITIAL_FS: FileSystemNode[] = [
  {
    name: 'home',
    type: 'directory',
    updatedAt: new Date().toISOString(),
    children: [
      {
        name: 'alarab',
        type: 'directory',
        updatedAt: new Date().toISOString(),
        children: [
          {
            name: 'memory.json',
            type: 'file',
            content: '[]',
            updatedAt: new Date().toISOString(),
          },
          {
            name: 'targets.txt',
            type: 'file',
            content: 'Target 1: Acquisition pending.\nTarget 2: Surveillance active.',
            updatedAt: new Date().toISOString(),
          },
          {
            name: 'ABOUT_SYSTEM.txt',
            type: 'file',
            content: 'SYSTEM SPECIFICATION:\n\nOS: AlArab Virtual Kernel v2.5\nFS: In-Memory Virtual File System (VFS)\n\nNOTE: This environment is persistent per browser session. All commands executed via the terminal are processed by the VFS kernel.',
            updatedAt: new Date().toISOString(),
          }
        ]
      }
    ]
  }
];

export class VirtualFileSystem {
  private root: FileSystemNode[];

  constructor() {
    const saved = localStorage.getItem('vfs_state');
    this.root = saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(INITIAL_FS));
  }

  save() {
    localStorage.setItem('vfs_state', JSON.stringify(this.root));
  }

  exportState(): string {
    return JSON.stringify(this.root, null, 2);
  }

  listFiles(path: string): string {
    // Mock implementation for root
    if (path === '/' || path === '') return this.root.map(n => n.name).join('\n');
    
    // Simple search
    if (path.includes('home') && path.includes('alarab')) {
        const alarab = this.root[0]?.children?.[0];
        if (alarab && alarab.children) {
            return alarab.children.map(n => n.type === 'directory' ? `${n.name}/` : n.name).join('\n');
        }
    }
    return "Directory not found or empty.";
  }

  readFile(path: string): string {
    const filename = path.split('/').pop();
    const alarab = this.root[0]?.children?.[0];
    if (alarab && alarab.children) {
        const file = alarab.children.find(n => n.name === filename);
        if (file && file.content !== undefined) return file.content;
    }
    return `Error: File ${path} not found.`;
  }

  writeFile(path: string, content: string): string {
    const filename = path.split('/').pop();
    if (!filename) return "Error: Invalid path";

    const alarab = this.root[0]?.children?.[0];
    if (alarab && alarab.children) {
        const existingIndex = alarab.children.findIndex(n => n.name === filename);
        const newNode: FileSystemNode = {
            name: filename,
            type: 'file',
            content: content,
            updatedAt: new Date().toISOString()
        };

        if (existingIndex >= 0) {
            alarab.children[existingIndex] = newNode;
        } else {
            alarab.children.push(newNode);
        }
        this.save();
        return `Success: Written to ${path}`;
    }
    return "Error: Could not write file.";
  }
  
  appendFile(path: string, content: string): string {
    const filename = path.split('/').pop();
    const alarab = this.root[0]?.children?.[0];
    if (alarab && alarab.children) {
        const file = alarab.children.find(n => n.name === filename);
        if (file && file.content !== undefined) {
            file.content += content;
            file.updatedAt = new Date().toISOString();
            this.save();
            return `Success: Appended to ${path}`;
        }
    }
    return `Error: File ${path} not found for appending.`;
  }

  deleteFile(path: string): string {
    // Simulating deleting /home/alarab or files inside it
    if (path === '/home/alarab') {
        if(this.root[0].children) {
            this.root[0].children = []; // Wipe it
            this.save();
            return "Success: Recursive delete of /home/alarab completed.";
        }
    }

    const filename = path.split('/').pop();
    const alarab = this.root[0]?.children?.[0];
    if (alarab && alarab.children) {
        const initialLen = alarab.children.length;
        alarab.children = alarab.children.filter(n => n.name !== filename);
        if (alarab.children.length < initialLen) {
            this.save();
            return `Success: Deleted ${path}`;
        }
    }
    return "Error: File not found or permission denied.";
  }
}