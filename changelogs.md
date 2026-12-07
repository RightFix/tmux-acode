# Changelogs

## [1.0.0] - Initial Release

- Install Tmux for ARM64 Linux
- Integration with Acode's built-in terminal
  
## [1.0.1] - Terminal issues

- Tmux to use alphine native command for installatio.  

## [1.0.2] - Command palette

- Added "Tmux: Open terminal in current directory" to Acode's command palette (Ctrl+Shift+P)
- Shared the same launch logic between the side button and the palette command

## [1.0.3] - Command API

- Register/unregister the palette command through the documented `acode.require('commands')` API
- Keep `acode.addCommand` and legacy `editor.commands` as compatibility fallbacks
- Use one shared command descriptor so registration and removal cannot drift
