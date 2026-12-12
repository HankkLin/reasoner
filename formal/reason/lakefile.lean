import Lake
open Lake DSL

package reasoner
lean_lib Logic

@[default_target]
lean_exe reason where
  root := `Main
  supportInterpreter := System.Platform.isWindows
  moreLinkArgs := if System.Platform.isWindows then #["-Wl,--no-insert-timestamp"] else #[]
