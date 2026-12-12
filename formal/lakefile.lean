import Lake
open Lake DSL

package asterisk

lean_lib Policy

@[default_target]
lean_exe revoke where
  root := `Main
  -- Use the pinned shared runtime and omit wall-clock PE timestamps on Windows.
  supportInterpreter := System.Platform.isWindows
  moreLinkArgs := if System.Platform.isWindows then #["-Wl,--no-insert-timestamp"] else #[]
