import { Behavior, FunctionDeclaration, Type } from '@google/genai';

export const ARMANA_TOOLS: FunctionDeclaration[] = [
  {
    name: 'list_directory',
    description: 'List files and folders inside an authorized workspace directory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: {
          type: Type.STRING,
          description: 'Relative or authorized directory path (defaults to ".").',
        },
      },
    },
  },
  {
    name: 'read_document',
    description: 'Read text contents of a document or code file inside an authorized directory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Path to the file to read.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'create_folder',
    description: 'Create a new folder inside an authorized directory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Folder path to create.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Create or update a file with code or text content inside an authorized directory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'File path to write.' },
        content: { type: Type.STRING, description: 'Full text or source code content.' },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'rename_or_move_file',
    description: 'Rename or move a file/folder between authorized locations.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sourcePath: { type: Type.STRING, description: 'Existing file or folder path.' },
        destinationPath: { type: Type.STRING, description: 'New file or folder path.' },
      },
      required: ['sourcePath', 'destinationPath'],
    },
  },
  {
    name: 'copy_file',
    description: 'Copy a file inside authorized directories.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sourcePath: { type: Type.STRING, description: 'Source file path.' },
        destinationPath: { type: Type.STRING, description: 'Destination file path.' },
      },
      required: ['sourcePath', 'destinationPath'],
    },
  },
  {
    name: 'scaffold_project',
    description: 'Generate a complete starter Python or Node.js coding project inside the authorized workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectName: { type: Type.STRING, description: 'Folder name for the new project.' },
        template: {
          type: Type.STRING,
          description: 'Project type: "python" or "node".',
        },
      },
      required: ['projectName', 'template'],
    },
  },
  {
    name: 'open_application',
    description: 'Open an approved Windows application such as chrome, explorer, terminal, vscode, or notepad.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: {
          type: Type.STRING,
          description: 'Allowed app identifier: chrome, explorer, terminal, vscode, or notepad.',
        },
        targetPath: {
          type: Type.STRING,
          description: 'Optional workspace path to open with explorer or vscode.',
        },
      },
      required: ['app'],
    },
  },
  {
    name: 'open_website',
    description: 'Open an http or https website URL.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: 'Full http/https URL.' },
      },
      required: ['url'],
    },
  },
  {
    name: 'get_system_info',
    description: 'Retrieve live CPU, RAM, disk space, uptime, and running processes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        detail: { type: Type.STRING, description: 'Optional focus area like cpu, memory, disk, or processes.' },
      },
    },
  },
  {
    name: 'run_powershell_or_command',
    description: 'Queue or execute an approved PowerShell / terminal command inside the authorized workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: 'The PowerShell or shell command to execute.' },
      },
      required: ['command'],
    },
  },
];

export const ARMANA_LIVE_TOOLS: FunctionDeclaration[] = ARMANA_TOOLS.map((tool) => ({
  ...tool,
  behavior: Behavior.NON_BLOCKING,
}));
