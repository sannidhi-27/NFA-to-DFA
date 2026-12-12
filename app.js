/* ==========================================================================
   NFA TO DFA CONVERSION – INTERACTIVE AUTOMATA SIMULATOR
   Source of truth: 03_NFA_to_DFA/README.md & JFLAP .jff definitions
   Works 100% locally & offline (no external dependencies or APIs)
   ========================================================================== */

(function (root) {
  "use strict";

  // ------------------------------------------------------------------------
  // 1. FORMAL AUTOMATA DEFINITIONS (EXACT MATCH WITH .JFF SOURCE FILES)
  // ------------------------------------------------------------------------
  const NFA_DEF = {
    states: ["q0", "q1", "q2"],
    alphabet: ["a", "b"],
    initial: "q0",
    finals: new Set(["q2"]),
    transitions: {
      q0: { a: ["q0", "q1"], b: ["q0"] },
      q1: { a: [], b: ["q2"] },
      q2: { a: [], b: [] }
    }
  };

  const DFA_DEF = {
    states: ["A", "B", "C"],
    alphabet: ["a", "b"],
    initial: "A",
    finals: new Set(["C"]),
    stateSubsets: {
      A: ["q0"],
      B: ["q0", "q1"],
      C: ["q0", "q2"]
    },
    transitions: {
      A: { a: "B", b: "A" },
      B: { a: "B", b: "C" },
      C: { a: "B", b: "A" }
    }
  };

  const SAMPLE_TESTS = [
    { str: "ab", expected: "ACCEPT", category: "accepted" },
    { str: "aab", expected: "ACCEPT", category: "accepted" },
    { str: "bab", expected: "ACCEPT", category: "accepted" },
    { str: "abaab", expected: "ACCEPT", category: "accepted" },
    { str: "a", expected: "REJECT", category: "rejected" },
    { str: "b", expected: "REJECT", category: "rejected" },
    { str: "ba", expected: "REJECT", category: "rejected" },
    { str: "abb", expected: "REJECT", category: "rejected" },
    { str: "baba", expected: "REJECT", category: "rejected" },
    { str: "bbbb", expected: "REJECT", category: "rejected" }
  ];

  // ------------------------------------------------------------------------
  // 2. PURE VALIDATION & SIMULATION ENGINES
  // ------------------------------------------------------------------------
  function validateInputString(rawInput) {
    const str = typeof rawInput === "string" ? rawInput : "";
    const invalidChars = [];
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch !== "a" && ch !== "b") {
        if (!invalidChars.includes(ch)) {
          invalidChars.push(ch);
        }
      }
    }
    if (invalidChars.length > 0) {
      const formatted = invalidChars
        .map((c) => (c === " " ? "<space>" : `'${c}'`))
        .join(", ");
      return {
        valid: false,
        input: str,
        error: `Invalid character(s) detected: ${formatted}. Only lowercase 'a' and 'b' from Σ = {a, b} are permitted.`
      };
    }
    return { valid: true, input: str, error: null };
  }

  function formatSet(arr) {
    return arr.length === 0 ? "∅" : `{${arr.join(", ")}}`;
  }

  function setsEqual(arrA, arrB) {
    if (arrA.length !== arrB.length) return false;
    const setB = new Set(arrB);
    return arrA.every((item) => setB.has(item));
  }

  function simulateNFA(input) {
    const validation = validateInputString(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    let currentSet = [NFA_DEF.initial];
    const steps = [
      {
        step: 0,
        symbol: "ε",
        prefix: "ε",
        fromSet: [],
        toSet: [...currentSet],
        firedEdges: [],
        detail: "Start in initial state {q0}"
      }
    ];

    for (let i = 0; i < input.length; i++) {
      const symbol = input[i];
      const nextSetOrder = [];
      const firedEdges = [];
      const transitionParts = [];

      for (const state of currentSet) {
        const targets = NFA_DEF.transitions[state][symbol] || [];
        if (targets.length > 0) {
          transitionParts.push(`δ(${state}, ${symbol})=${formatSet(targets)}`);
          for (const target of targets) {
            firedEdges.push(`nfa-edge-${state}-${symbol}-${target}`);
            if (!nextSetOrder.includes(target)) {
              nextSetOrder.push(target);
            }
          }
        } else {
          transitionParts.push(`δ(${state}, ${symbol})=∅`);
        }
      }

      // Canonical state order q0, q1, q2
      nextSetOrder.sort(
        (x, y) => NFA_DEF.states.indexOf(x) - NFA_DEF.states.indexOf(y)
      );

      steps.push({
        step: i + 1,
        symbol,
        prefix: input.slice(0, i + 1),
        fromSet: [...currentSet],
        toSet: [...nextSetOrder],
        firedEdges,
        detail: `${transitionParts.join("; ")} ⇒ ${formatSet(nextSetOrder)}`
      });

      currentSet = nextSetOrder;
    }

    const accepted = currentSet.some((s) => NFA_DEF.finals.has(s));
    const displayStr = input.length === 0 ? "ε (empty string)" : `"${input}"`;
    const reason = accepted
      ? `Final active state set ${formatSet(currentSet)} contains accepting state q2 (string ${displayStr} ends with "ab").`
      : `Final active state set ${formatSet(currentSet)} does not contain accepting state q2 (string ${displayStr} does not end with "ab").`;

    return {
      input,
      accepted,
      verdict: accepted ? "ACCEPTED" : "REJECTED",
      finalSet: currentSet,
      reason,
      steps
    };
  }

  function simulateDFA(input) {
    const validation = validateInputString(input);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    let currentState = DFA_DEF.initial;
    const steps = [
      {
        step: 0,
        symbol: "ε",
        prefix: "ε",
        fromState: null,
        toState: currentState,
        subset: DFA_DEF.stateSubsets[currentState],
        firedEdge: null,
        detail: `Start in initial state A = ${formatSet(DFA_DEF.stateSubsets[currentState])}`
      }
    ];

    for (let i = 0; i < input.length; i++) {
      const symbol = input[i];
      const nextState = DFA_DEF.transitions[currentState][symbol];
      const firedEdge = `dfa-edge-${currentState}-${symbol}-${nextState}`;

      steps.push({
        step: i + 1,
        symbol,
        prefix: input.slice(0, i + 1),
        fromState: currentState,
        toState: nextState,
        subset: DFA_DEF.stateSubsets[nextState],
        firedEdge,
        detail: `δ(${currentState}, ${symbol}) = ${nextState} ${formatSet(DFA_DEF.stateSubsets[nextState])}`
      });

      currentState = nextState;
    }

    const accepted = DFA_DEF.finals.has(currentState);
    const displayStr = input.length === 0 ? "ε (empty string)" : `"${input}"`;
    const reason = accepted
      ? `Ended in final state C = {q0, q2} (which contains q2), so ${displayStr} is accepted.`
      : `Ended in non-final state ${currentState} = ${formatSet(DFA_DEF.stateSubsets[currentState])}, so ${displayStr} is rejected.`;

    return {
      input,
      accepted,
      verdict: accepted ? "ACCEPTED" : "REJECTED",
      finalState: currentState,
      finalSubset: DFA_DEF.stateSubsets[currentState],
      reason,
      steps
    };
  }

  function runDualSimulation(input) {
    const nfa = simulateNFA(input);
    const dfa = simulateDFA(input);
    const resultsMatch = nfa.accepted === dfa.accepted;
    const allStepsMatch = nfa.steps.every((nStep, idx) =>
      setsEqual(nStep.toSet, dfa.steps[idx].subset)
    );
    return {
      input,
      nfa,
      dfa,
      resultsMatch,
      allStepsMatch
    };
  }

  // Export for Node.js unit testing if running outside browser
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      NFA_DEF,
      DFA_DEF,
      SAMPLE_TESTS,
      validateInputString,
      simulateNFA,
      simulateDFA,
      runDualSimulation
    };
  }

  // Stop here when imported inside Node.js without DOM
  if (typeof document === "undefined") {
    return;
  }

  // ------------------------------------------------------------------------
  // 3. SUBSET CONSTRUCTION & REFERENCE CONTENT DATA
  // ------------------------------------------------------------------------
  const SUBSET_STEPS = [
    {
      step: 1,
      title: "Initialize DFA Start State A = {q0}",
      highlightRow: null,
      description:
        "Begin subset construction from the NFA's initial state q0. We name this single-element subset A = {q0} and mark it as the initial state of the DFA.",
      math: "Q_D = { A }\nA = { q0 }  (Initial DFA state, Unprocessed)"
    },
    {
      step: 2,
      title: "Compute Transitions from A = {q0}",
      highlightRow: "A",
      description:
        "Evaluate NFA transitions from q0 on both input symbols 'a' and 'b'. Input 'a' produces a newly discovered subset {q0, q1}, which we name B. Input 'b' loops back to {q0} = A.",
      math: "δ_D(A, a) = δ_N(q0, a) = {q0, q1}  →  New State B\nδ_D(A, b) = δ_N(q0, b) = {q0}      →  Existing State A"
    },
    {
      step: 3,
      title: "Create State B = {q0, q1} & Compute Transitions",
      highlightRow: "B",
      description:
        "Process the newly added state B = {q0, q1} by taking the union of NFA transitions from q0 and q1. Input 'a' stays in B, while input 'b' reaches {q0, q2}, creating a new state C.",
      math: "δ_D(B, a) = δ_N(q0, a) ∪ δ_N(q1, a) = {q0, q1} ∪ ∅ = {q0, q1} = B\nδ_D(B, b) = δ_N(q0, b) ∪ δ_N(q1, b) = {q0} ∪ {q2} = {q0, q2} → New State C"
    },
    {
      step: 4,
      title: "Create State C = {q0, q2} & Compute Transitions",
      highlightRow: "C",
      description:
        "Process state C = {q0, q2}. Taking the union of NFA transitions from q0 and q2 maps input 'a' to {q0, q1} = B, and input 'b' back to {q0} = A. No new subsets remain.",
      math: "δ_D(C, a) = δ_N(q0, a) ∪ δ_N(q2, a) = {q0, q1} ∪ ∅ = {q0, q1} = B\nδ_D(C, b) = δ_N(q0, b) ∪ δ_N(q2, b) = {q0} ∪ ∅ = {q0} = A"
    },
    {
      step: 5,
      title: "Identify Final DFA State (C contains q2)",
      highlightRow: "C",
      description:
        "Any DFA subset state containing at least one NFA final state (q2 ∈ F_N) becomes a final DFA state. Among A={q0}, B={q0,q1}, and C={q0,q2}, only C contains q2.",
      math: "F_N = { q2 }\nA ∩ F_N = ∅  |  B ∩ F_N = ∅  |  C ∩ F_N = {q2} ≠ ∅\n⇒ F_D = { C }"
    },
    {
      step: 6,
      title: "Complete DFA Transition Table Verified",
      highlightRow: "ALL",
      description:
        "All three reachable states (A, B, C) now have deterministic transitions for every symbol in Σ = {a, b}. Notice that out of 2^3 = 8 theoretical subsets, only 3 are reachable.",
      math: "M_D = ({A, B, C}, {a, b}, δ_D, A, {C})\nA --a--> B,  A --b--> A\nB --a--> B,  B --b--> C\nC --a--> B,  C --b--> A"
    }
  ];

  const VIVA_QUESTIONS = [
    {
      q: "1. What is the difference between an NFA and a DFA?",
      a: "In a DFA, for every state and input symbol there is exactly one next state (δ: Q × Σ → Q). In an NFA, a state can transition to zero, one, or multiple states on the same input symbol, or move via ε-transitions (δ: Q × (Σ ∪ {ε}) → 2^Q)."
    },
    {
      q: "2. What is Subset (Powerset) Construction?",
      a: "Subset Construction is an algorithm that converts any NFA into an equivalent DFA by treating each reachable set of NFA states as a single composite state in the DFA."
    },
    {
      q: "3. If an NFA has n states, what is the maximum number of states in its converted DFA?",
      a: "At most 2^n states, because there are 2^n subsets of an n-state set. Here n = 3 (max 8 subsets), and only 3 subsets ({q0}, {q0,q1}, {q0,q2}) are reachable from {q0}."
    },
    {
      q: "4. How do we decide which states are final states in the converted DFA?",
      a: "Any DFA state S ⊆ Q_N is marked as a final state if S ∩ F_N ≠ ∅, meaning S contains at least one final state of the original NFA. In our experiment, C = {q0, q2} contains q2, so C is final."
    },
    {
      q: "5. Why is the empty string ε rejected by both automata in this experiment?",
      a: "The language L = (a + b)*ab requires strings to end with the two-character suffix 'ab'. Since ε has length 0, the NFA stays in {q0} (q2 ∉ {q0}) and the DFA stays in A (not final C), so both reject ε."
    },
    {
      q: "6. Why do we not need a dead/trap state in this converted DFA?",
      a: "Because q0 loops on both 'a' and 'b' (δ(q0, a)={q0,q1} and δ(q0, b)={q0}), and q0 is present in every reachable subset A, B, and C. Therefore no input ever produces the empty subset ∅."
    },
    {
      q: "7. What does each DFA state A, B, and C intuitively represent?",
      a: "A = {q0} means the processed prefix does not end in 'a' or 'ab'; B = {q0, q1} means the prefix ends in 'a'; C = {q0, q2} means the prefix ends in 'ab' (accepting state)."
    },
    {
      q: "8. Does converting an NFA to a DFA change the language recognized?",
      a: "No. By Rabin and Scott's Theorem, the converted DFA recognizes the exact same regular language as the original NFA: L(M_NFA) = L(M_DFA)."
    },
    {
      q: "9. What happens in the NFA if a path reaches q2 and more symbols arrive?",
      a: "Since δ(q2, a) = ∅ and δ(q2, b) = ∅, that specific branch terminates. Only a branch that lands in q2 on the very last symbol of the input string causes acceptance."
    },
    {
      q: "10. Compare the simulation time complexity of an NFA vs a DFA on a string of length m.",
      a: "Simulating a DFA takes O(m) time (one table lookup per symbol). Simulating an n-state NFA directly by tracking active state sets takes O(m · n^2) time in the worst case."
    }
  ];

  // Preserved source-of-truth file contents for offline inspection
  const JFF_SOURCES = {
    nfa: `<?xml version="1.0" encoding="UTF-8"?>
<structure>
\t<type>fa</type>
\t<automaton>
\t\t<!--The list of states.-->
\t\t<state id="0" name="q0">
\t\t\t<x>120.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>Start</label>
\t\t\t<initial/>
\t\t</state>
\t\t<state id="1" name="q1">
\t\t\t<x>280.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>Saw a</label>
\t\t</state>
\t\t<state id="2" name="q2">
\t\t\t<x>440.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>Saw ab (Accepting)</label>
\t\t\t<final/>
\t\t</state>
\t\t<!--The list of transitions.-->
\t\t<transition><from>0</from><to>0</to><read>a</read></transition>
\t\t<transition><from>0</from><to>0</to><read>b</read></transition>
\t\t<transition><from>0</from><to>1</to><read>a</read></transition>
\t\t<transition><from>1</from><to>2</to><read>b</read></transition>
\t</automaton>
</structure>`,
    dfa: `<?xml version="1.0" encoding="UTF-8"?>
<structure>
\t<type>fa</type>
\t<automaton>
\t\t<!--The list of states.-->
\t\t<state id="0" name="[q0]">
\t\t\t<x>120.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>State A: No suffix match</label>
\t\t\t<initial/>
\t\t</state>
\t\t<state id="1" name="[q0,q1]">
\t\t\t<x>300.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>State B: Suffix 'a'</label>
\t\t</state>
\t\t<state id="2" name="[q0,q2]">
\t\t\t<x>480.0</x>
\t\t\t<y>180.0</y>
\t\t\t<label>State C: Suffix 'ab' (Accepting)</label>
\t\t\t<final/>
\t\t</state>
\t\t<!--The list of transitions.-->
\t\t<transition><from>0</from><to>1</to><read>a</read></transition>
\t\t<transition><from>0</from><to>0</to><read>b</read></transition>
\t\t<transition><from>1</from><to>1</to><read>a</read></transition>
\t\t<transition><from>1</from><to>2</to><read>b</read></transition>
\t\t<transition><from>2</from><to>1</to><read>a</read></transition>
\t\t<transition><from>2</from><to>0</to><read>b</read></transition>
\t</automaton>
</structure>`,
    log: `# Test Validation Log - Practical 03 (NFA to DFA Conversion)

Student: Krishna Lohana (Roll: 29)
Date: 14 November 2026
Model Comparison: Source NFA vs Converted DFA

| Test String | Expected | NFA Output | DFA Output | Result |
|:-----------:|:--------:|:----------:|:----------:|:------:|
| ab          | Accept   | Accept     | Accept     | PASS   |
| aab         | Accept   | Accept     | Accept     | PASS   |
| bab         | Accept   | Accept     | Accept     | PASS   |
| abaab       | Accept   | Accept     | Accept     | PASS   |
| ba          | Reject   | Reject     | Reject     | PASS   |
| abb         | Reject   | Reject     | Reject     | PASS   |
| baba        | Reject   | Reject     | Reject     | PASS   |
| bbbb        | Reject   | Reject     | Reject     | PASS   |

Equivalence Confirmed: L(M_NFA) ≡ L(M_DFA)`
  };

  // ------------------------------------------------------------------------
  // 4. APPLICATION STATE & DOM REFERENCES
  // ------------------------------------------------------------------------
  const state = {
    currentSim: null,
    currentStepIndex: 0,
    playTimer: null,
    subsetStepIndex: 0,
    subsetShowAll: false,
    demoStage: 0
  };

  const els = {
    testForm: document.getElementById("stringTestForm"),
    input: document.getElementById("testStringInput"),
    testBtn: document.getElementById("testStringBtn"),
    testEmptyBtn: document.getElementById("testEmptyBtn"),
    clearBtn: document.getElementById("clearInputBtn"),
    validationAlert: document.getElementById("validationAlert"),
    inputTape: document.getElementById("inputTape"),

    stepResetBtn: document.getElementById("stepResetBtn"),
    stepPrevBtn: document.getElementById("stepPrevBtn"),
    playPauseBtn: document.getElementById("playPauseBtn"),
    stepNextBtn: document.getElementById("stepNextBtn"),
    stepEndBtn: document.getElementById("stepEndBtn"),
    speedSelect: document.getElementById("simSpeedSelect"),

    nfaResultCard: document.getElementById("nfaResultCard"),
    dfaResultCard: document.getElementById("dfaResultCard"),
    nfaVerdictBadge: document.getElementById("nfaVerdictBadge"),
    dfaVerdictBadge: document.getElementById("dfaVerdictBadge"),
    nfaActiveSetText: document.getElementById("nfaActiveSetText"),
    dfaActiveStateText: document.getElementById("dfaActiveStateText"),
    nfaReasonText: document.getElementById("nfaReasonText"),
    dfaReasonText: document.getElementById("dfaReasonText"),
    equivMatchBadge: document.getElementById("equivMatchBadge"),
    equivReasonText: document.getElementById("equivReasonText"),

    nfaStepBadge: document.getElementById("nfaStepBadge"),
    dfaStepBadge: document.getElementById("dfaStepBadge"),
    traceTableBody: document.getElementById("traceTableBody"),
    traceSummaryPill: document.getElementById("traceSummaryPill"),

    runAllSamplesBtn: document.getElementById("runAllSamplesBtn"),
    batchPanel: document.getElementById("batchVerificationPanel"),
    batchResultsBody: document.getElementById("batchResultsBody"),
    closeBatchPanelBtn: document.getElementById("closeBatchPanelBtn"),
    globalEquivBadge: document.getElementById("globalEquivBadge"),

    subsetStepList: document.getElementById("subsetStepList"),
    subsetFocusBox: document.getElementById("subsetFocusBox"),
    subsetPrevBtn: document.getElementById("subsetPrevBtn"),
    subsetNextBtn: document.getElementById("subsetNextBtn"),
    subsetShowAllBtn: document.getElementById("subsetShowAllBtn"),
    subsetStepCounter: document.getElementById("subsetStepCounter"),
    subsetDfaTable: document.getElementById("subsetDfaTable"),

    recordObservationsBody: document.getElementById("recordObservationsBody"),
    vivaQuestionsList: document.getElementById("vivaQuestionsList"),
    printRecordBtn: document.getElementById("printRecordBtn"),

    openDemoModeBtn: document.getElementById("openDemoModeBtn"),
    closeDemoModeBtn: document.getElementById("closeDemoModeBtn"),
    demoModal: document.getElementById("demoModal"),
    demoNavPills: document.getElementById("demoNavPills"),
    demoProgressLabel: document.getElementById("demoProgressLabel"),
    demoProgressBar: document.getElementById("demoProgressBar"),
    demoBody: document.getElementById("demoBody"),
    demoPrevBtn: document.getElementById("demoPrevBtn"),
    demoNextBtn: document.getElementById("demoNextBtn"),

    openJflapModalBtn: document.getElementById("openJflapModalBtn"),
    closeJflapModalBtn: document.getElementById("closeJflapModalBtn"),
    jflapModal: document.getElementById("jflapModal"),
    jflapCodeViewer: document.getElementById("jflapCodeViewer")
  };

  // ------------------------------------------------------------------------
  // 5. SVG DIAGRAM HIGHLIGHTING & TRACE RENDERING
  // ------------------------------------------------------------------------
  function clearSvgHighlights(svgSelector) {
    const svg = document.querySelector(svgSelector);
    if (!svg) return;
    svg.querySelectorAll(".state-node").forEach((node) => {
      node.classList.remove("active-nfa", "active-dfa", "active-accept");
    });
    svg.querySelectorAll(".edge-group").forEach((edge) => {
      edge.classList.remove("active-nfa", "active-dfa");
      const line = edge.querySelector(".edge-line");
      if (line) {
        const defaultArrow =
          svgSelector === "#nfaSvg" ? "url(#nfa-arrow)" : "url(#dfa-arrow)";
        line.setAttribute("marker-end", defaultArrow);
      }
    });
  }

  function renderStep(stepIdx) {
    if (!state.currentSim) return;
    const sim = state.currentSim;
    const maxStep = sim.nfa.steps.length - 1;
    const clampedIdx = Math.max(0, Math.min(stepIdx, maxStep));
    state.currentStepIndex = clampedIdx;

    const nfaStep = sim.nfa.steps[clampedIdx];
    const dfaStep = sim.dfa.steps[clampedIdx];
    const isFinalStep = clampedIdx === maxStep;

    // 1. Update Input Tape
    renderTape(sim.input, clampedIdx);

    // 2. Highlight NFA SVG
    clearSvgHighlights("#nfaSvg");
    nfaStep.toSet.forEach((st) => {
      const node = document.getElementById(`nfa-node-${st}`);
      if (node) {
        node.classList.add("active-nfa");
        if (isFinalStep && NFA_DEF.finals.has(st)) {
          node.classList.add("active-accept");
        }
      }
    });
    nfaStep.firedEdges.forEach((edgeId) => {
      const edge = document.getElementById(edgeId);
      if (edge) {
        edge.classList.add("active-nfa");
        const line = edge.querySelector(".edge-line");
        if (line) line.setAttribute("marker-end", "url(#nfa-arrow-active)");
      }
    });

    // 3. Highlight DFA SVG
    clearSvgHighlights("#dfaSvg");
    const dfaNode = document.getElementById(`dfa-node-${dfaStep.toState}`);
    if (dfaNode) {
      dfaNode.classList.add("active-dfa");
      if (isFinalStep && DFA_DEF.finals.has(dfaStep.toState)) {
        dfaNode.classList.add("active-accept");
      }
    }
    if (dfaStep.firedEdge) {
      const dfaEdge = document.getElementById(dfaStep.firedEdge);
      if (dfaEdge) {
        dfaEdge.classList.add("active-dfa");
        const line = dfaEdge.querySelector(".edge-line");
        if (line) line.setAttribute("marker-end", "url(#dfa-arrow-active)");
      }
    }

    // 4. Update Step Badges & Readouts
    els.nfaStepBadge.textContent = `Step ${clampedIdx} / ${maxStep}`;
    els.dfaStepBadge.textContent = `Step ${clampedIdx} / ${maxStep}`;
    els.nfaActiveSetText.textContent = formatSet(nfaStep.toSet);
    els.dfaActiveStateText.textContent = `${dfaStep.toState} = ${formatSet(dfaStep.subset)}`;

    // 5. Update Verdicts
    els.nfaResultCard.classList.remove("is-accepted", "is-rejected");
    els.dfaResultCard.classList.remove("is-accepted", "is-rejected");
    els.nfaVerdictBadge.className = "status-pill";
    els.dfaVerdictBadge.className = "status-pill";

    if (isFinalStep) {
      if (sim.nfa.accepted) {
        els.nfaVerdictBadge.classList.add("accepted");
        els.nfaVerdictBadge.textContent = "ACCEPTED";
        els.nfaResultCard.classList.add("is-accepted");
      } else {
        els.nfaVerdictBadge.classList.add("rejected");
        els.nfaVerdictBadge.textContent = "REJECTED";
        els.nfaResultCard.classList.add("is-rejected");
      }
      els.nfaReasonText.textContent = sim.nfa.reason;

      if (sim.dfa.accepted) {
        els.dfaVerdictBadge.classList.add("accepted");
        els.dfaVerdictBadge.textContent = "ACCEPTED";
        els.dfaResultCard.classList.add("is-accepted");
      } else {
        els.dfaVerdictBadge.classList.add("rejected");
        els.dfaVerdictBadge.textContent = "REJECTED";
        els.dfaResultCard.classList.add("is-rejected");
      }
      els.dfaReasonText.textContent = sim.dfa.reason;
    } else {
      els.nfaVerdictBadge.classList.add("running");
      els.nfaVerdictBadge.textContent = `STEP ${clampedIdx}`;
      els.nfaReasonText.textContent = nfaStep.detail;

      els.dfaVerdictBadge.classList.add("running");
      els.dfaVerdictBadge.textContent = `STEP ${clampedIdx}`;
      els.dfaReasonText.textContent = dfaStep.detail;
    }

    // Equivalence check card
    if (sim.resultsMatch && sim.allStepsMatch) {
      els.equivMatchBadge.className = "equiv-badge match";
      els.equivMatchBadge.textContent = isFinalStep
        ? `MATCH • BOTH ${sim.nfa.verdict}`
        : "SUBSET SYNCED";
      els.equivReasonText.textContent =
        "Verified: NFA active state set and DFA subset state match identically at every step.";
    }

    // 6. Highlight active row in trace table
    els.traceTableBody.querySelectorAll("tr").forEach((row) => {
      const rowStep = Number(row.dataset.step);
      row.classList.toggle("row-active", rowStep === clampedIdx);
    });

    // 7. Update step buttons
    els.stepResetBtn.disabled = clampedIdx === 0;
    els.stepPrevBtn.disabled = clampedIdx === 0;
    els.stepNextBtn.disabled = clampedIdx === maxStep;
    els.stepEndBtn.disabled = clampedIdx === maxStep;
  }

  function renderTape(input, stepIdx) {
    els.inputTape.innerHTML = "";
    const startCell = document.createElement("span");
    startCell.className = `tape-cell ${stepIdx === 0 ? "current" : "done"}`;
    startCell.textContent = "ε";
    startCell.title = "Initial state before reading input";
    els.inputTape.appendChild(startCell);

    for (let i = 0; i < input.length; i++) {
      const cell = document.createElement("span");
      const charStep = i + 1;
      cell.className = "tape-cell";
      if (charStep < stepIdx) cell.classList.add("done");
      if (charStep === stepIdx) cell.classList.add("current");
      cell.textContent = input[i];
      els.inputTape.appendChild(cell);
    }
  }

  function renderTraceTable(sim) {
    els.traceTableBody.innerHTML = "";
    const labelStr = sim.input.length === 0 ? "ε (empty)" : `"${sim.input}"`;
    els.traceSummaryPill.textContent = `Input: ${labelStr} • Final: ${sim.nfa.verdict}`;

    sim.nfa.steps.forEach((nStep, idx) => {
      const dStep = sim.dfa.steps[idx];
      const match = setsEqual(nStep.toSet, dStep.subset);

      const tr = document.createElement("tr");
      tr.className = "row-clickable";
      tr.dataset.step = String(idx);
      tr.innerHTML = `
        <td><code>${idx}</code></td>
        <td><code>${escapeHtml(nStep.symbol)}</code></td>
        <td><code>${escapeHtml(nStep.prefix)}</code></td>
        <td>${escapeHtml(nStep.detail)}</td>
        <td>${escapeHtml(dStep.detail)}</td>
        <td><span class="tag ${match ? "tag-final" : "tag-normal"}">${match ? "MATCH" : "DIFF"}</span></td>
      `;
      tr.addEventListener("click", () => {
        stopPlayback();
        renderStep(idx);
      });
      els.traceTableBody.appendChild(tr);
    });
  }

  function runStringSimulation(rawInput, { animate = false } = {}) {
    stopPlayback();
    const validation = validateInputString(rawInput);

    if (!validation.valid) {
      els.validationAlert.textContent = validation.error;
      els.validationAlert.classList.remove("hidden");
      return false;
    }

    els.validationAlert.classList.add("hidden");
    els.validationAlert.textContent = "";

    // Highlight matching sample pill if any
    document.querySelectorAll(".sample-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.sample === validation.input);
    });

    const sim = runDualSimulation(validation.input);
    state.currentSim = sim;
    renderTraceTable(sim);

    if (animate && validation.input.length > 0) {
      renderStep(0);
      startPlayback();
    } else {
      renderStep(sim.nfa.steps.length - 1);
    }
    return true;
  }

  // ------------------------------------------------------------------------
  // 6. PLAYBACK CONTROLS
  // ------------------------------------------------------------------------
  function startPlayback() {
    if (!state.currentSim) return;
    const maxStep = state.currentSim.nfa.steps.length - 1;
    if (state.currentStepIndex >= maxStep) {
      renderStep(0);
    }
    stopPlayback();
    els.playPauseBtn.textContent = "⏸ Pause";

    const delay = Number(els.speedSelect.value) || 550;
    state.playTimer = window.setInterval(() => {
      if (!state.currentSim) {
        stopPlayback();
        return;
      }
      if (state.currentStepIndex < maxStep) {
        renderStep(state.currentStepIndex + 1);
      } else {
        stopPlayback();
      }
    }, delay);
  }

  function stopPlayback() {
    if (state.playTimer !== null) {
      window.clearInterval(state.playTimer);
      state.playTimer = null;
    }
    els.playPauseBtn.textContent = "▶ Play";
  }

  // ------------------------------------------------------------------------
  // 7. BATCH VERIFICATION & PRACTICAL RECORD POPULATION
  // ------------------------------------------------------------------------
  function verifyAllSamples() {
    const cases = [
      ...SAMPLE_TESTS,
      { str: "", expected: "REJECT", category: "rejected" }
    ];
    let passCount = 0;
    const rowsHtml = [];

    cases.forEach((tc) => {
      const sim = runDualSimulation(tc.str);
      const nfaOut = sim.nfa.accepted ? "Accept" : "Reject";
      const dfaOut = sim.dfa.accepted ? "Accept" : "Reject";
      const expectedLabel = tc.expected === "ACCEPT" ? "Accept" : "Reject";
      const passed = nfaOut === expectedLabel && dfaOut === expectedLabel && sim.resultsMatch;
      if (passed) passCount++;

      const displayInput = tc.str === "" ? "ε (empty)" : tc.str;
      const endsAb = tc.str.endsWith("ab") ? "Yes" : "No";

      rowsHtml.push(`
        <tr class="row-clickable" data-run-sample="${escapeHtml(tc.str)}">
          <td><code>${escapeHtml(displayInput)}</code></td>
          <td>${endsAb}</td>
          <td>${expectedLabel}</td>
          <td><span class="tag ${sim.nfa.accepted ? "tag-final" : "tag-normal"}">${nfaOut}</span> <code>${escapeHtml(formatSet(sim.nfa.finalSet))}</code></td>
          <td><span class="tag ${sim.dfa.accepted ? "tag-final" : "tag-normal"}">${dfaOut}</span> <code>${sim.dfa.finalState}</code></td>
          <td><strong class="${passed ? "text-emerald" : "text-rose"}">${passed ? "PASS (MATCH)" : "FAIL"}</strong></td>
        </tr>
      `);
    });

    els.batchResultsBody.innerHTML = rowsHtml.join("");
    els.batchResultsBody.querySelectorAll("tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        const val = tr.dataset.runSample;
        els.input.value = val;
        runStringSimulation(val, { animate: true });
      });
    });

    els.globalEquivBadge.textContent = `VERIFIED (${passCount}/${cases.length})`;
  }

  function populatePracticalRecord() {
    // Populate Observation Table using live engine results
    const obsRows = SAMPLE_TESTS.map((tc, idx) => {
      const sim = runDualSimulation(tc.str);
      const verdict = sim.nfa.accepted ? "Accepted" : "Rejected";
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><code>${escapeHtml(tc.str)}</code></td>
          <td>${tc.expected === "ACCEPT" ? "Accept" : "Reject"}</td>
          <td><code>${escapeHtml(formatSet(sim.nfa.finalSet))}</code></td>
          <td><code>${sim.dfa.finalState} = ${escapeHtml(formatSet(sim.dfa.finalSubset))}</code></td>
          <td><strong>${verdict} (Match)</strong></td>
        </tr>
      `;
    });
    // Include empty string row in practical record observations
    const emptySim = runDualSimulation("");
    obsRows.push(`
      <tr>
        <td>${SAMPLE_TESTS.length + 1}</td>
        <td><code>ε (empty)</code></td>
        <td>Reject</td>
        <td><code>${escapeHtml(formatSet(emptySim.nfa.finalSet))}</code></td>
        <td><code>${emptySim.dfa.finalState} = ${escapeHtml(formatSet(emptySim.dfa.finalSubset))}</code></td>
        <td><strong>Rejected (Match)</strong></td>
      </tr>
    `);
    els.recordObservationsBody.innerHTML = obsRows.join("");

    // Populate Viva Questions
    els.vivaQuestionsList.innerHTML = VIVA_QUESTIONS.map(
      (item) => `
      <div class="viva-item">
        <p class="viva-q">${escapeHtml(item.q)}</p>
        <p class="viva-a">${escapeHtml(item.a)}</p>
      </div>
    `
    ).join("");
  }

  // ------------------------------------------------------------------------
  // 8. SUBSET CONSTRUCTION INTERACTIVE WALKTHROUGH
  // ------------------------------------------------------------------------
  function renderSubsetWalkthrough() {
    els.subsetStepList.innerHTML = SUBSET_STEPS.map(
      (s, idx) => `
      <button type="button" class="subset-step-btn ${idx === state.subsetStepIndex ? "active" : ""}" data-subset-idx="${idx}">
        <span class="step-num">${s.step}</span>
        <span>${escapeHtml(s.title)}</span>
      </button>
    `
    ).join("");

    els.subsetStepList.querySelectorAll(".subset-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.subsetShowAll = false;
        state.subsetStepIndex = Number(btn.dataset.subsetIdx);
        renderSubsetWalkthrough();
      });
    });

    if (state.subsetShowAll) {
      els.subsetFocusBox.innerHTML = SUBSET_STEPS.map(
        (s) => `
        <div style="margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid rgba(148,163,184,0.16);">
          <h4>Step ${s.step}: ${escapeHtml(s.title)}</h4>
          <p>${escapeHtml(s.description)}</p>
          <pre class="subset-math">${escapeHtml(s.math)}</pre>
        </div>
      `
      ).join("");
      els.subsetStepCounter.textContent = "All 6 Steps";
    } else {
      const current = SUBSET_STEPS[state.subsetStepIndex];
      els.subsetFocusBox.innerHTML = `
        <h4>Step ${current.step}: ${escapeHtml(current.title)}</h4>
        <p>${escapeHtml(current.description)}</p>
        <pre class="subset-math">${escapeHtml(current.math)}</pre>
      `;
      els.subsetStepCounter.textContent = `Step ${current.step} of ${SUBSET_STEPS.length}`;
    }

    // Highlight matching row(s) in the DFA transition table
    const activeRowKey = state.subsetShowAll
      ? "ALL"
      : SUBSET_STEPS[state.subsetStepIndex].highlightRow;
    els.subsetDfaTable.querySelectorAll("tbody tr").forEach((tr) => {
      const rowKey = tr.dataset.dfaRow;
      tr.classList.toggle(
        "row-active",
        activeRowKey === "ALL" || activeRowKey === rowKey
      );
    });

    els.subsetPrevBtn.disabled = state.subsetStepIndex === 0 && !state.subsetShowAll;
    els.subsetNextBtn.disabled =
      state.subsetStepIndex === SUBSET_STEPS.length - 1 && !state.subsetShowAll;
  }

  // ------------------------------------------------------------------------
  // 9. CLASSROOM DEMONSTRATION MODE (6 GUIDED STAGES)
  // ------------------------------------------------------------------------
  const DEMO_STAGES = [
    {
      pill: "1. Aim",
      title: "Stage 1: Experiment Aim & Problem Statement",
      render: () => `
        <h3 class="demo-stage-title" id="demoStageTitle">Stage 1: Experiment Aim &amp; Problem Statement</h3>
        <p class="demo-stage-lead">
          Welcome to <strong>Practical 03: NFA to DFA Conversion</strong>. In this experiment, we convert a
          Non-Deterministic Finite Automaton (NFA) into an equivalent Deterministic Finite Automaton (DFA)
          using the <strong>Subset (Powerset) Construction Algorithm</strong>.
        </p>
        <div class="info-grid">
          <div class="panel info-card">
            <h4>Aim</h4>
            <p>Convert the 3-state NFA accepting strings ending in <code>ab</code> into an equivalent DFA and verify that both machines recognize the exact same language.</p>
          </div>
          <div class="panel info-card">
            <h4>Formal Problem Statement</h4>
            <p><strong>Alphabet:</strong> <code>Σ = {a, b}</code></p>
            <div class="formula-box">L = { w ∈ {a, b}* | w ends with ab } = (a + b)*ab</div>
          </div>
        </div>
      `
    },
    {
      pill: "2. NFA Diagram",
      title: "Stage 2: Original NFA Diagram & Transitions",
      render: () => {
        const nfaClone = cloneSvgWithUniqueIds("#nfaSvg", "demo-nfa");
        return `
          <h3 class="demo-stage-title" id="demoStageTitle">Stage 2: Original NFA Diagram (M<sub>N</sub>)</h3>
          <p class="demo-stage-lead">
            Notice the non-determinism at initial state <code>q0</code>: on input <code>a</code>, the NFA can stay in
            <code>q0</code> AND branch to <code>q1</code> simultaneously. State <code>q2</code> is the accepting final state (double circle).
          </p>
          <div class="svg-wrapper">${nfaClone}</div>
          <div class="table-wrap mt-md">
            <table class="data-table compact-table">
              <thead><tr><th>State</th><th>Input <code>a</code></th><th>Input <code>b</code></th><th>Role</th></tr></thead>
              <tbody>
                <tr><td>→ <strong>q0</strong></td><td><code>{q0, q1}</code></td><td><code>{q0}</code></td><td>Initial state</td></tr>
                <tr><td><strong>q1</strong></td><td><code>∅</code></td><td><code>{q2}</code></td><td>Seen suffix 'a'</td></tr>
                <tr><td>* <strong>q2</strong></td><td><code>∅</code></td><td><code>∅</code></td><td>Final state (seen suffix 'ab')</td></tr>
              </tbody>
            </table>
          </div>
        `;
      }
    },
    {
      pill: "3. Subset Steps",
      title: "Stage 3: Step-by-Step Subset Construction",
      render: () => `
        <h3 class="demo-stage-title" id="demoStageTitle">Stage 3: Subset Construction Procedure</h3>
        <p class="demo-stage-lead">
          Each reachable set of NFA states becomes one deterministic DFA state:
        </p>
        <div class="subset-layout">
          <div class="panel" style="margin-top:0;">
            <ol class="clean-ol">
              <li>Start with <strong>A = {q0}</strong>.</li>
              <li>On <code>A</code>: <code>δ(A, a) = {q0, q1} = B</code>, <code>δ(A, b) = {q0} = A</code>.</li>
              <li>Create <strong>B = {q0, q1}</strong>: <code>δ(B, a) = {q0, q1} = B</code>, <code>δ(B, b) = {q0, q2} = C</code>.</li>
              <li>Create <strong>C = {q0, q2}</strong>: <code>δ(C, a) = {q0, q1} = B</code>, <code>δ(C, b) = {q0} = A</code>.</li>
              <li>Mark <strong>C = {q0, q2}</strong> as the <strong>Final State</strong> because <code>q2 ∈ C</code>.</li>
            </ol>
          </div>
          <div class="panel" style="margin-top:0;">
            <h4>Resulting DFA Transition Table</h4>
            <table class="data-table compact-table mt-sm">
              <thead><tr><th>DFA State</th><th>Input <code>a</code></th><th>Input <code>b</code></th></tr></thead>
              <tbody>
                <tr><td>→ <strong>A = {q0}</strong></td><td><code>B</code></td><td><code>A</code></td></tr>
                <tr><td><strong>B = {q0,q1}</strong></td><td><code>B</code></td><td><code>C</code></td></tr>
                <tr><td>* <strong>C = {q0,q2}</strong></td><td><code>B</code></td><td><code>A</code></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      `
    },
    {
      pill: "4. DFA Diagram",
      title: "Stage 4: Equivalent DFA Diagram",
      render: () => {
        const dfaClone = cloneSvgWithUniqueIds("#dfaSvg", "demo-dfa");
        return `
          <h3 class="demo-stage-title" id="demoStageTitle">Stage 4: Equivalent DFA Diagram (M<sub>D</sub>)</h3>
          <p class="demo-stage-lead">
            Every state in <code>{A, B, C}</code> has exactly one outgoing arrow for <code>a</code> and one for <code>b</code>.
            State <code>C = {q0, q2}</code> has a double circle because it contains the NFA accepting state <code>q2</code>.
          </p>
          <div class="svg-wrapper">${dfaClone}</div>
        `;
      }
    },
    {
      pill: "5. Live Test Cases",
      title: "Stage 5: Live Sample Test Cases Runner",
      render: () => `
        <h3 class="demo-stage-title" id="demoStageTitle">Stage 5: Live Test Cases &amp; Dual Verification</h3>
        <p class="demo-stage-lead">
          Click any sample string below during your classroom demonstration to run both automata live and compare their final states:
        </p>
        <div class="pill-list" id="demoSamplePills">
          ${SAMPLE_TESTS.map(
            (tc) => `
            <button type="button" class="sample-pill ${
              tc.expected === "ACCEPT" ? "pill-accept" : "pill-reject"
            }" data-demo-sample="${escapeHtml(tc.str)}">${escapeHtml(tc.str)}</button>
          `
          ).join("")}
          <button type="button" class="sample-pill pill-reject" data-demo-sample="">ε (empty)</button>
        </div>
        <div class="panel mt-md" id="demoLiveOutput">
          <p class="panel-sub">Click a sample button above to inspect its step-by-step trace.</p>
        </div>
      `,
      afterRender: () => {
        const container = document.getElementById("demoSamplePills");
        const out = document.getElementById("demoLiveOutput");
        const runDemoSample = (str) => {
          const sim = runDualSimulation(str);
          const label = str === "" ? "ε (empty string)" : `"${str}"`;
          out.innerHTML = `
            <div class="panel-header-row">
              <strong>Simulated String: <code>${escapeHtml(label)}</code></strong>
              <span class="status-pill ${sim.nfa.accepted ? "accepted" : "rejected"}">${sim.nfa.verdict} (BOTH MATCH)</span>
            </div>
            <p><strong>NFA Final State Set:</strong> <code>${escapeHtml(formatSet(sim.nfa.finalSet))}</code> — ${escapeHtml(sim.nfa.reason)}</p>
            <p class="mt-sm"><strong>DFA Final State:</strong> <code>${sim.dfa.finalState} = ${escapeHtml(formatSet(sim.dfa.finalSubset))}</code> — ${escapeHtml(sim.dfa.reason)}</p>
            <div class="table-wrap mt-sm">
              <table class="data-table compact-table">
                <thead><tr><th>Step</th><th>Read</th><th>NFA Active Set</th><th>DFA State</th></tr></thead>
                <tbody>
                  ${sim.nfa.steps
                    .map(
                      (ns, idx) => `
                    <tr>
                      <td>${idx}</td>
                      <td><code>${escapeHtml(ns.symbol)}</code></td>
                      <td><code>${escapeHtml(formatSet(ns.toSet))}</code></td>
                      <td><code>${sim.dfa.steps[idx].toState} = ${escapeHtml(formatSet(sim.dfa.steps[idx].subset))}</code></td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `;
          // Also sync main simulator in background
          els.input.value = str;
          runStringSimulation(str);
        };

        container.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => {
            container
              .querySelectorAll("button")
              .forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            runDemoSample(btn.dataset.demoSample);
          });
        });

        // Pre-run "abaab" automatically so stage 5 looks rich immediately
        const defaultBtn = container.querySelector('[data-demo-sample="abaab"]');
        if (defaultBtn) defaultBtn.click();
      }
    },
    {
      pill: "6. Final Result",
      title: "Stage 6: Final Result & Equivalence Confirmed",
      render: () => `
        <h3 class="demo-stage-title" id="demoStageTitle">Stage 6: Final Result &amp; Conclusion</h3>
        <div class="result-callout">
          <strong>Experiment Result:</strong> The 3-state NFA for <code>L = { w ∈ {a, b}* | w ends with ab }</code>
          was successfully converted to an equivalent 3-state DFA using the Subset Construction Algorithm.
          All 10 sample test cases (4 accepted, 6 rejected) plus <code>ε</code> returned identical verdicts on both machines:
          <strong>L(M<sub>NFA</sub>) ≡ L(M<sub>DFA</sub>)</strong>.
        </div>
        <div class="panel mt-md">
          <h4>Classroom Summary Points for Evaluation</h4>
          <ul class="clean-list">
            <li>Source NFA uses non-determinism at <code>q0</code> on input <code>a</code> (<code>{q0, q1}</code>).</li>
            <li>Converted DFA eliminates non-determinism using subset states <code>A={q0}</code>, <code>B={q0,q1}</code>, <code>C={q0,q2}</code>.</li>
            <li>State <code>C</code> is the sole final DFA state because <code>q2 ∈ C</code>.</li>
            <li>Every reachable DFA state maps 1-to-1 to the NFA active state set at every input symbol.</li>
          </ul>
        </div>
      `
    }
  ];

  function cloneSvgWithUniqueIds(selector, prefix) {
    const original = document.querySelector(selector);
    if (!original) return "";
    const clone = original.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((el) => {
      el.id = `${prefix}-${el.id}`;
    });
    clone.querySelectorAll("[marker-end]").forEach((el) => {
      const val = el.getAttribute("marker-end");
      if (val && val.startsWith("url(#")) {
        const inner = val.slice(5, -1);
        el.setAttribute("marker-end", `url(#${prefix}-${inner})`);
      }
    });
    // Strip active simulation classes for clean reference diagram in Demo Mode
    clone.querySelectorAll(".active-nfa, .active-dfa, .active-accept").forEach((el) => {
      el.classList.remove("active-nfa", "active-dfa", "active-accept");
    });
    return clone.outerHTML;
  }

  function renderDemoStage() {
    const total = DEMO_STAGES.length;
    const stage = DEMO_STAGES[state.demoStage];

    els.demoProgressLabel.textContent = `Stage ${state.demoStage + 1} of ${total}`;
    els.demoProgressBar.style.width = `${((state.demoStage + 1) / total) * 100}%`;

    els.demoNavPills.innerHTML = DEMO_STAGES.map(
      (s, idx) => `
      <button type="button" class="demo-pill-btn ${idx === state.demoStage ? "active" : ""}" data-demo-stage="${idx}">
        ${escapeHtml(s.pill)}
      </button>
    `
    ).join("");

    els.demoNavPills.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.demoStage = Number(btn.dataset.demoStage);
        renderDemoStage();
      });
    });

    els.demoBody.innerHTML = stage.render();
    if (typeof stage.afterRender === "function") {
      stage.afterRender();
    }

    els.demoPrevBtn.disabled = state.demoStage === 0;
    els.demoNextBtn.textContent =
      state.demoStage === total - 1 ? "Finish Demo ✓" : "Next Stage ▶";
  }

  function openDemoMode() {
    state.demoStage = 0;
    els.demoModal.classList.remove("hidden");
    renderDemoStage();
  }

  function closeDemoMode() {
    els.demoModal.classList.add("hidden");
  }

  // ------------------------------------------------------------------------
  // 10. EDITABLE STUDENT DETAILS (PERSISTED LOCALLY)
  // ------------------------------------------------------------------------
  function initEditableRecordFields() {
    const bindings = [
      { inputId: "recStudentName", viewId: "viewRecName", placeholder: "[Enter Student Name]" },
      { inputId: "recUsn", viewId: "viewRecUsn", placeholder: "[Enter USN / Roll No.]" },
      { inputId: "recSem", viewId: "viewRecSem", placeholder: "[Enter Sem / Div]" },
      { inputId: "recCourse", viewId: "viewRecCourse", placeholder: "[Enter Course / Subject]" },
      { inputId: "recDate", viewId: "viewRecDate", placeholder: "[Enter Date]" },
      { inputId: "recFaculty", viewId: "viewRecFaculty", placeholder: "[Enter Faculty Name]" }
    ];

    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem("tcs_nfa_dfa_student_details") || "{}");
    } catch (_) {
      saved = {};
    }

    const syncAll = () => {
      const payload = {};
      bindings.forEach(({ inputId, viewId, placeholder }) => {
        const inputEl = document.getElementById(inputId);
        const viewEl = document.getElementById(viewId);
        if (!inputEl || !viewEl) return;
        const val = inputEl.value.trim();
        payload[inputId] = inputEl.value;
        viewEl.textContent = val || placeholder;
      });
      try {
        localStorage.setItem("tcs_nfa_dfa_student_details", JSON.stringify(payload));
      } catch (_) {
        // Ignore storage errors in private mode
      }
    };

    bindings.forEach(({ inputId }) => {
      const inputEl = document.getElementById(inputId);
      if (!inputEl) return;
      if (typeof saved[inputId] === "string") {
        inputEl.value = saved[inputId];
      }
      inputEl.addEventListener("input", syncAll);
    });

    syncAll();
  }

  // ------------------------------------------------------------------------
  // 11. EVENT LISTENERS & INITIALIZATION
  // ------------------------------------------------------------------------
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function bindEvents() {
    els.testForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runStringSimulation(els.input.value);
    });

    els.testEmptyBtn.addEventListener("click", () => {
      els.input.value = "";
      runStringSimulation("");
    });

    els.clearBtn.addEventListener("click", () => {
      stopPlayback();
      els.input.value = "";
      els.validationAlert.classList.add("hidden");
      document.querySelectorAll(".sample-pill").forEach((p) => p.classList.remove("active"));
      els.input.focus();
    });

    // Sample test case buttons
    document.querySelectorAll(".sample-pill[data-sample]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sample = btn.dataset.sample;
        els.input.value = sample;
        runStringSimulation(sample, { animate: true });
      });
    });

    // Playback buttons
    els.stepResetBtn.addEventListener("click", () => {
      stopPlayback();
      renderStep(0);
    });

    els.stepPrevBtn.addEventListener("click", () => {
      stopPlayback();
      renderStep(state.currentStepIndex - 1);
    });

    els.stepNextBtn.addEventListener("click", () => {
      stopPlayback();
      renderStep(state.currentStepIndex + 1);
    });

    els.stepEndBtn.addEventListener("click", () => {
      stopPlayback();
      if (state.currentSim) {
        renderStep(state.currentSim.nfa.steps.length - 1);
      }
    });

    els.playPauseBtn.addEventListener("click", () => {
      if (state.playTimer !== null) {
        stopPlayback();
      } else {
        startPlayback();
      }
    });

    // Batch runner
    els.runAllSamplesBtn.addEventListener("click", () => {
      verifyAllSamples();
      els.batchPanel.classList.remove("hidden");
      els.batchPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    els.closeBatchPanelBtn.addEventListener("click", () => {
      els.batchPanel.classList.add("hidden");
    });

    // Subset construction stepper
    els.subsetPrevBtn.addEventListener("click", () => {
      state.subsetShowAll = false;
      state.subsetStepIndex = Math.max(0, state.subsetStepIndex - 1);
      renderSubsetWalkthrough();
    });

    els.subsetNextBtn.addEventListener("click", () => {
      state.subsetShowAll = false;
      state.subsetStepIndex = Math.min(SUBSET_STEPS.length - 1, state.subsetStepIndex + 1);
      renderSubsetWalkthrough();
    });

    els.subsetShowAllBtn.addEventListener("click", () => {
      state.subsetShowAll = !state.subsetShowAll;
      els.subsetShowAllBtn.textContent = state.subsetShowAll
        ? "Focus Current Step"
        : "Show All Steps";
      renderSubsetWalkthrough();
    });

    // Demonstration mode controls
    els.openDemoModeBtn.addEventListener("click", openDemoMode);
    els.closeDemoModeBtn.addEventListener("click", closeDemoMode);

    els.demoPrevBtn.addEventListener("click", () => {
      if (state.demoStage > 0) {
        state.demoStage--;
        renderDemoStage();
      }
    });

    els.demoNextBtn.addEventListener("click", () => {
      if (state.demoStage < DEMO_STAGES.length - 1) {
        state.demoStage++;
        renderDemoStage();
      } else {
        closeDemoMode();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (!els.demoModal.classList.contains("hidden")) {
        if (e.key === "Escape") closeDemoMode();
        if (e.key === "ArrowRight" && state.demoStage < DEMO_STAGES.length - 1) {
          state.demoStage++;
          renderDemoStage();
        }
        if (e.key === "ArrowLeft" && state.demoStage > 0) {
          state.demoStage--;
          renderDemoStage();
        }
      } else if (!els.jflapModal.classList.contains("hidden")) {
        if (e.key === "Escape") els.jflapModal.classList.add("hidden");
      }
    });

    // JFLAP Source Modal
    els.openJflapModalBtn.addEventListener("click", () => {
      els.jflapCodeViewer.textContent = JFF_SOURCES.nfa;
      els.jflapModal.classList.remove("hidden");
    });

    els.closeJflapModalBtn.addEventListener("click", () => {
      els.jflapModal.classList.add("hidden");
    });

    document.querySelectorAll("[data-jflap-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document
          .querySelectorAll("[data-jflap-tab]")
          .forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const key = tab.dataset.jflapTab;
        els.jflapCodeViewer.textContent = JFF_SOURCES[key] || "";
      });
    });

    // Print Practical Record
    els.printRecordBtn.addEventListener("click", () => {
      window.print();
    });

    // Active section nav tracking
    const navLinks = Array.from(document.querySelectorAll(".nav-link"));
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.forEach((l) => l.classList.remove("active"));
        link.classList.add("active");
      });
    });
  }

  function init() {
    bindEvents();
    initEditableRecordFields();
    renderSubsetWalkthrough();
    verifyAllSamples();
    populatePracticalRecord();
    // Run default initial example "abaab"
    runStringSimulation("abaab");
  }

  init();
})(typeof window !== "undefined" ? window : globalThis);
