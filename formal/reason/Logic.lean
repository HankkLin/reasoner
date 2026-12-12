import Lean.Data.Json
import Std

/- One bit per proposition. Positive literal i means bit i-1 is set.
   The low bits describe the circumstances, higher bits the possible
   responses and derived facts. Rules never contain executable text. -/
namespace Asterisk

structure Rule where
  id : Nat
  «when» : List Int
  «then» : Int
  scope : Bool
  deriving Lean.FromJson, Lean.ToJson

structure Policy where
  facts : Nat
  outcomes : Nat
  rules : List Rule
  given : List Int
  ask : Int
  deriving Lean.FromJson, Lean.ToJson

def holds (world : Nat) (lit : Int) : Bool :=
  world.testBit (lit.natAbs - 1) == (lit > 0)

def applies (world : Nat) (r : Rule) : Bool :=
  r.when.all (holds world)

def accepts (world : Nat) (r : Rule) : Bool :=
  !applies world r || holds world r.then

def feasible (p : Policy) (w : Nat) : Bool :=
  p.given.all (holds w) && p.rules.all (fun r => !r.scope || accepts w r)

def respects (rs : List Rule) (w : Nat) : Bool :=
  rs.all (accepts w)

def world (p : Policy) (context response : Nat) : Nat :=
  context + response * 2 ^ p.facts

def choices (p : Policy) (context : Nat) : List Nat :=
  ((List.range (2 ^ p.outcomes)).map (world p context)).filter (feasible p)

def allGood (p : Policy) (context : Nat) : List Nat :=
  (choices p context).filter (respects p.rules)

theorem choicesCover (p : Policy) (c a : Nat) (bound : a < 2 ^ p.outcomes)
    (possible : feasible p (world p c a)) : world p c a ∈ choices p c := by
  exact List.mem_filter.mpr ⟨List.mem_map.mpr ⟨a, List.mem_range.mpr bound, rfl⟩, possible⟩

theorem compliantIff (p : Policy) (c w : Nat) :
    w ∈ allGood p c ↔
      (∃ a, a < 2 ^ p.outcomes ∧ world p c a = w) ∧
      feasible p w = true ∧ respects p.rules w = true := by
  simp only [allGood, choices, List.mem_filter, List.mem_map, List.mem_range, and_assoc]

end Asterisk
#print axioms Asterisk.choicesCover
#print axioms Asterisk.compliantIff
