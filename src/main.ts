import plugin from '../plugin.json';

interface AcodeAlert {
  (title: string, message: string): void;
}

interface AcodeConfirm {
  (title: string, message: string): Promise<boolean>;
}

interface AcodeSelect {
  (title: string, options: string[]): Promise<string | null>;
}

interface Terminal {
  id: string;
}

interface TerminalModule {
  create(options: { name: string }): Promise<Terminal>;
  write(id: string, content: string): Promise<void>;
}

interface AcodeCommand {
  name: string;
  description: string;
  bindKey?: string | { win?: string; mac?: string };
  exec: (editor?: unknown, args?: unknown) => void | Promise<void>;
}

interface CommandApi {
  add: (cmd: AcodeCommand) => void;
  remove: (name: string) => void;
}

interface CommandsModule {
  addCommand?: (cmd: AcodeCommand) => void;
  removeCommand?: (name: string) => void;
  registry?: { add: (cmd: AcodeCommand) => void; remove: (name: string) => void };
}

interface EditorManager {
  isCodeMirror: boolean;
  activeFile?: { path?: string; filename?: string } | null;
  on(event: string, callback: () => void): void;
  off(event: string, callback: () => void): void;
  editor: EditorCommands;
  getActiveFile?: () => { path?: string; filename?: string } | null;
}

interface EditorCommands {
  commands: {
    addCommand: (cmd: AcodeCommand) => void;
    removeCommand: (name: string) => void;
  };
  activeFile?: { path?: string; filename?: string } | null;
  on(event: string, callback: () => void): void;
  off(event: string, callback: () => void): void;
}

interface AcodeModule {
  require: (module: string) => unknown;
  addCommand?: (cmd: AcodeCommand) => void;
  removeCommand?: (name: string) => void;
  setPluginInit: (id: string, initFn: (baseUrl: string, $page: unknown, ctx: { cacheFileUrl: string; cacheFile: unknown }) => Promise<void>) => void;
  setPluginUnmount: (id: string, unmountFn: () => void) => void;
}

let acode: AcodeModule;
let editorManager: EditorManager;
let alert: AcodeAlert;
let terminal: TerminalModule;

const COMMAND_NAME = 'tmux-open';
const COMMAND_DESCRIPTION = 'Tmux: Open terminal in current directory';

class OpenCodeAlpinePlugin {
  baseUrl = '';
  private sideBtn: { show: () => void; hide: () => void } | null = null;
  private commandApi: CommandApi | null = null;

  async init(): Promise<void> {
    const win = window as Window & { acode?: AcodeModule; editorManager?: EditorManager };
    acode = win.acode as AcodeModule;
    editorManager = win.editorManager as EditorManager;
    
    alert = acode.require('alert') as AcodeAlert;
    terminal = acode.require('terminal') as TerminalModule;

    this.registerCommands();
    this.setupSideButton();
  }

  private getCommands(): CommandApi | null {
    if (this.commandApi) return this.commandApi;

    try {
      const cmds = acode.require('commands') as CommandsModule | null | undefined;
      if (cmds && typeof cmds.addCommand === 'function' && typeof cmds.removeCommand === 'function') {
        this.commandApi = {
          add: (cmd) => cmds.addCommand!(cmd),
          remove: (name) => cmds.removeCommand!(name),
        };
        return this.commandApi;
      }
      if (cmds?.registry && typeof cmds.registry.add === 'function') {
        this.commandApi = {
          add: (cmd) => cmds.registry!.add(cmd),
          remove: (name) => cmds.registry!.remove(name),
        };
        return this.commandApi;
      }
    } catch { /* fall through */ }

    if (typeof acode.addCommand === 'function' && typeof acode.removeCommand === 'function') {
      this.commandApi = {
        add: (cmd) => acode.addCommand!(cmd),
        remove: (name) => acode.removeCommand!(name),
      };
      return this.commandApi;
    }

    const legacy = editorManager?.editor?.commands;
    if (legacy && typeof legacy.addCommand === 'function' && typeof legacy.removeCommand === 'function') {
      this.commandApi = {
        add: (cmd) => legacy.addCommand(cmd),
        remove: (name) => legacy.removeCommand(name),
      };
      return this.commandApi;
    }

    return null;
  }

  private registerCommands(): void {
    const commands = this.getCommands();
    if (!commands) return;

    commands.add({
      name: COMMAND_NAME,
      description: COMMAND_DESCRIPTION,
      exec: () => this.openTmux(),
    });
  }

  private getDirectory(filePath: string): string {
    const parts = filePath.split('/');
    parts.pop();
    let newPath = parts.join('/') || '/';
    if (newPath.includes('files/alpine/home')) {
      const paths = newPath.split('files/alphine/home')
      newPath = paths[1] || ''
    }
    else {
      const paths = newPath.split('storage/emulated/0')
      newPath = `../sdcard${paths[1]}`
    }
    return newPath
  }

  private getHeader(): HTMLElement | null {
    const root = document.querySelector("#root");
    return root?.querySelector('header') as HTMLElement | null;
  }

  private async openTmux(): Promise<void> {
    let filePath = '';

    const file = editorManager.activeFile as { path?: string; uri?: string; location?: string } | null;
    if (file?.path) filePath = file.path;
    else if (file?.uri) filePath = file.uri;
    else if (file?.location) filePath = file.location;

    if (!filePath && editorManager.editor) {
      const editorView = editorManager.editor as { state?: { doc?: { toString?: () => string } } };
      if (editorView.state?.doc?.toString) {
        alert('Tmux Terminal', 'Terminal active but no file path. Using default directory.');
        const term = await terminal.create({ name: 'Tmux' });
        await terminal.write(term.id, "apk add  tmux\r\n");
        await terminal.write(term.id, "tmux\r\n");
        return;
      }
    }

    if (!filePath) {
      const term = await terminal.create({ name: 'Tmux' });
      await terminal.write(term.id, "apk add tmux\r\n");
      await terminal.write(term.id, "tmux\r\n");
      return;
    }

    const dir = this.getDirectory(filePath);
    const term = await terminal.create({ name: 'Tmux' });
    await terminal.write(term.id, "cd " + dir + "\r\n");
    await terminal.write(term.id, "tmux\r\n");
  }

  private setupSideButton(): void {
    const SideButton = acode.require('sideButton') as (options: {
      text: string;
      icon: string;
      onclick: () => void | Promise<void>;
      backgroundColor?: string;
      textColor?: string;
    }) => { show: () => void; hide: () => void };

    this.sideBtn = SideButton({
      text: 'Tmux',
      icon: 'tmux-icon',
      onclick: () => this.openTmux(),
      backgroundColor: '#4CAF50',
      textColor: '#fff',
    });

    this.sideBtn.show();
  }


  async destroy(): Promise<void> {
    this.commandApi?.remove(COMMAND_NAME);
    this.commandApi = null;
    if (this.sideBtn) {
      this.sideBtn.hide();
      this.sideBtn = null;
    }
  }
}

const win = window as Window & { acode?: AcodeModule };
if (win.acode) {
  const opencodePlugin = new OpenCodeAlpinePlugin();
  win.acode.setPluginInit(plugin.id, async (baseUrl: string, $page: unknown, { cacheFileUrl, cacheFile }: { cacheFileUrl: string; cacheFile: unknown }) => {
    if (!baseUrl.endsWith('/')) baseUrl += '/';
    opencodePlugin.baseUrl = baseUrl;
    await opencodePlugin.init();
  });
  win.acode.setPluginUnmount(plugin.id, () => opencodePlugin.destroy());
}

export {};