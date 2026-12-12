import Policy
open Lean

structure Input where
  policy : String
  expired : String
  grants : List Grant
  deriving FromJson

def policyVersion := "membership-only-v1"

def validId (id : String) : Bool := !id.isEmpty && id.length ≤ 64

def runRequest (line : String) : Except String Json := do
  let json ← Json.parse line
  let input : Input ← fromJson? json
  if input.policy != policyVersion || !validId input.expired || input.grants.length > 64 ||
      !input.grants.all (fun g => validId g.membership && validId g.benefit) then
    throw "Invalid request"
  return Json.mkObj [("policy", toJson policyVersion),
    ("grants", toJson (revoke input.expired input.grants))]

def main : IO UInt32 := do
  let stdin ← IO.getStdin
  let mut bytes := ByteArray.empty
  while bytes.size ≤ 32768 do
    let chunk ← stdin.read 4096
    if chunk.isEmpty then break
    bytes := bytes ++ chunk
  if bytes.size > 32768 then return 1
  let some line := String.fromUTF8? bytes | return 1
  match runRequest line with
  | .ok result => IO.println result.compress; return 0
  | .error _ => return 1
