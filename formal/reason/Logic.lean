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

def contexts (p : Policy) : List Nat :=
  (List.range (2 ^ p.facts)).filter (fun c => !(choices p c).isEmpty)

def blocked (p : Policy) : List Nat :=
  (contexts p).filter (fun c => (allGood p c).isEmpty)

def solutions (p : Policy) : List Nat :=
  (contexts p).flatMap (allGood p)

def supports (p : Policy) (claim : Int) : Bool :=
  let ws := solutions p
  !ws.isEmpty && ws.all (fun w => holds w claim)

-- A reported conflict is reachable. Every available response violates a rule.
theorem conflictSound (p : Policy) (c : Nat) (h : c ∈ blocked p) :
    c < 2 ^ p.facts ∧ choices p c ≠ [] ∧
    ∀ a < 2 ^ p.outcomes, feasible p (world p c a) = true →
      respects p.rules (world p c a) ≠ true := by
  obtain ⟨hc, he⟩ := List.mem_filter.mp h
  obtain ⟨hb, haveChoice⟩ := List.mem_filter.mp hc
  refine ⟨List.mem_range.mp hb, ?_, ?_⟩
  · intro none
    simp [none] at haveChoice
  · intro a bound possible good
    have mem : world p c a ∈ allGood p c :=
      List.mem_filter.mpr ⟨choicesCover p c a bound possible, good⟩
    simp [List.isEmpty_iff.mp he] at mem

-- An empty blocked list establishes a compliant option in each reachable case.
theorem clearSound (p : Policy) (clear : blocked p = []) (c : Nat)
    (hc : c ∈ contexts p) : ∃ w, w ∈ allGood p c := by
  cases h : allGood p c with
  | cons w tail => exact ⟨w, by simp⟩
  | nil =>
    have bad : c ∈ blocked p := List.mem_filter.mpr ⟨hc, by simp [h]⟩
    simp [clear] at bad

-- This proof also requires a model. An impossible premise never proves a claim.
theorem answerSound (p : Policy) (lit : Int) (h : supports p lit = true) :
    solutions p ≠ [] ∧ ∀ c ∈ contexts p, ∀ w ∈ allGood p c, holds w lit = true := by
  obtain ⟨nonempty, all⟩ := Bool.and_eq_true_iff.mp h
  constructor
  · intro none
    simp [none] at nonempty
  · intro c hc w hw
    exact List.all_eq_true.mp all w (List.mem_flatMap.mpr ⟨c, hc, hw⟩)

-- Remove a clause only while the remaining rules still exclude all candidates.
-- Deletion is monotone, so no surviving clause can subsequently be dropped.
def minimize (rules : List Rule) (candidates : List Nat) : List Rule :=
  rules.foldl (fun kept r =>
    let trial := kept.filter (fun s => s.id != r.id)
    if candidates.any (respects trial) then kept else trial) rules

def nextRule (known : List Int) (r : Rule) : Bool :=
  !known.contains r.then && r.when.all (fun l => known.contains l)

theorem stepSound (w : Nat) (known : List Int) (r : Rule)
    (evidence : ∀ l ∈ known, holds w l = true) (ready : nextRule known r = true)
    (ok : accepts w r = true) : holds w r.then = true := by
  have active : applies w r = true := List.all_eq_true.mpr (by
    intro l hl
    have h := List.all_eq_true.mp (Bool.and_eq_true_iff.mp ready).2 l hl
    exact evidence l (by simpa using h))
  simpa [accepts, active] using ok

-- Return only complete chains. Some valid conclusions need reasoning by cases.
def chain (rules : List Rule) (goal : Int) (known : List Int) (ids : List Nat) :
    Nat → List Nat
  | 0 => if known.contains goal then ids.reverse else []
  | fuel + 1 =>
    if known.contains goal then ids.reverse
    else match rules.find? (nextRule known) with
      | none => []
      | some r => chain rules goal (r.then :: known) (r.id :: ids) fuel

-- In an unresolved case, which single additional observations would settle
-- the question? Require a witness so that an impossible observation is
-- never suggested. These are conditional statements about compliant worlds.
def sufficient (ws : List Nat) (premise goal : Int) : Bool :=
  ws.any (fun w => holds w premise) &&
    ws.all (fun w => !holds w premise || holds w goal)

theorem sufficientSound (ws : List Nat) (premise goal : Int)
    (h : sufficient ws premise goal = true) :
    (∃ w ∈ ws, holds w premise = true) ∧
    ∀ w ∈ ws, holds w premise = true → holds w goal = true := by
  obtain ⟨witness, all⟩ := Bool.and_eq_true_iff.mp h
  refine ⟨List.any_eq_true.mp witness, ?_⟩
  intro w hw hp
  have ok := List.all_eq_true.mp all w hw
  simpa [hp] using ok

def observations (p : Policy) (ws : List Nat) (goal : Int) : List Int :=
  let literals := (List.range (p.facts + p.outcomes)).flatMap (fun i =>
    let lit := Int.ofNat (i + 1)
    [lit, -lit])
  literals.filter (fun lit => lit.natAbs != p.ask.natAbs && sufficient ws lit goal)

structure Report where
  verdict : String
  reachable : Nat
  blocked : List Nat
  choices : Nat
  examples : List Nat
  core : List Nat
  steps : List Nat
  forYes : List Int
  forNo : List Int
  deriving Lean.ToJson

def inspect (p : Policy) : Report := Id.run do
  let active := contexts p
  let n := active.length
  if active.isEmpty then return ⟨"impossible", 0, [], 0, [], [], [], [], []⟩
  let conflicts := blocked p
  if let c :: _ := conflicts then
    let available := choices p c
    let core := minimize (p.rules.filter (fun r => !r.scope)) available
    let examples := if available.length ≤ 12 then available else
      core.filterMap (fun r => available.find? (respects (core.filter (fun s => s.id != r.id))))
    return ⟨"conflict", n, conflicts, available.length, examples, core.map Rule.id, [], [], []⟩
  let good := solutions p
  if p.ask == 0 then return ⟨"clear", n, [], good.length, good.take 1, [], [], [], []⟩
  let yes := supports p p.ask
  if yes || supports p (-p.ask) then
    let goal := if yes then p.ask else -p.ask
    let contrary := (List.range (2 ^ (p.facts + p.outcomes))).filter (fun w =>
      p.given.all (holds w) && !holds w goal)
    let core := minimize p.rules contrary
    let steps := chain core goal p.given [] core.length
    return ⟨if yes then "yes" else "no", n, [], good.length, good.take 1, core.map Rule.id, steps, [], []⟩
  let forYes := observations p good p.ask
  let forNo := observations p good (-p.ask)
  -- Same circumstances but two outcomes means an underdetermined answer.
  -- Otherwise there is a condition distinguishing yes from no.
  for c in active do
    let options := allGood p c
    if let some y := options.find? (fun w => holds w p.ask) then
      if let some z := options.find? (fun w => !holds w p.ask) then
        return ⟨"undetermined", n, [], good.length, [y,z], [], [], forYes, forNo⟩
  let y := good.find? (fun w => holds w p.ask)
  let z := good.find? (fun w => !holds w p.ask)
  return ⟨"conditional", n, [], good.length, y.toList ++ z.toList, [], [], forYes, forNo⟩

end Asterisk
#print axioms Asterisk.choicesCover
#print axioms Asterisk.compliantIff
#print axioms Asterisk.conflictSound
#print axioms Asterisk.clearSound
#print axioms Asterisk.answerSound
#print axioms Asterisk.stepSound
#print axioms Asterisk.sufficientSound
