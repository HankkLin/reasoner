import Logic
open Lean Asterisk

def valid (p : Policy) : Bool :=
  let n := p.facts + p.outcomes
  let lit := fun (l : Int) => l != 0 && l.natAbs ≤ n
  p.facts ≤ 8 && p.outcomes > 0 && p.outcomes ≤ 10 && n ≤ 13 &&
  p.rules.length ≤ 20 && p.rules.any (fun r => !r.scope) &&
  p.rules.map Rule.id == (List.range p.rules.length).map (· + 1) &&
  p.rules.all (fun r => r.when.length ≤ 8 && r.when.all lit && lit r.then) &&
  p.given.length ≤ n && p.given.all lit && p.ask.natAbs ≤ n

def runRequest (line : String) : Except String Json := do
  let input : List Policy ← fromJson? (← Json.parse line)
  if input.isEmpty || input.length > 64 || !input.all valid then throw "Invalid request"
  return toJson (input.map Asterisk.inspect)

def main : IO UInt32 := do
  let stdin ← IO.getStdin
  let mut bytes := ByteArray.empty
  while bytes.size ≤ 262144 do
    let chunk ← stdin.read 8192
    if chunk.isEmpty then break
    bytes := bytes ++ chunk
  if bytes.size > 262144 then return 1
  let some line := String.fromUTF8? bytes | return 1
  match runRequest line with
  | .ok result => IO.println result.compress; return 0
  | .error _ => return 1
