import type {PolicyModel,Clause} from "../server/shared/policy.ts";

export type PolicyCase={
  title:string;
  question:string;
  model:PolicyModel;
  origin:"Example"|"Manual"|"Document";
  pages?:{page:number;text:string}[];
  sourceLink?:{label:string;url:string};
  suggestion?:{action:string;explain:string;model:PolicyModel;factChange?:{title:string;changedTitle:string;detail:string}};
  note?:string;
};

function rule(when:number[],then:number,quote:string,kind:Clause["kind"]="rule"):Clause {
  return {when,then,quote,kind,page:1};
}

const school:PolicyModel={
  facts:["The decision is final","The reason is confidential","Consent was given"],
  outcomes:["Send a guardian notice","Include the reason"],
  rules:[
    rule([1],4,"§1. Notify the guardian of every final decision."),
    rule([4],5,"§2. Every notice to a guardian must include the reason."),
    rule([2,-3],-5,"§3. Without consent, confidential reasons must never be disclosed to guardians."),
    rule([-1],-4,"§4. Do not send a guardian notice for a preliminary decision."),
    rule([5],4,"§5. The guardian notice is the only channel for sharing the reason.","scope")
  ], given:[],ask:0,unresolved:[]
};
const exception="§2. Every notice must include the reason unless it is confidential and consent is absent.";
const repaired={...school,rules:[school.rules[0],rule([4,-2],5,exception),rule([4,3],5,exception),...school.rules.slice(2)]};

const plan:PolicyModel={
  facts:["I have Pro","I move to Plus"],
  outcomes:["Registration starts active","Pro ends","Registration stays active","I keep user status","I keep Chat"],
  rules:[
    rule([5],6,"§3. An account with active registration belongs to a user."),
    rule([1],3,"§8. A Pro account has active registration. Switching it to Plus ends Pro."),
    rule([1,2],4,"§8. A Pro account has active registration. Switching it to Plus ends Pro."),
    rule([3,4],5,"§5. Ending Pro leaves the account’s registration active."),
    rule([6],7,"§11. Every user can use Chat.")
  ],given:[1,2],ask:7,unresolved:[]
};

// D.3 is a one-way implication. A fork blocks the inference of termination
// without establishing that the license is still active.
const github:PolicyModel={
  facts:["You published your own code","You opted out of AI training","You removed the repository",
    "You closed your account","Nobody forked your code before removal"],
  outcomes:["The original §D.4 license covered AI training","The §D.4 license ended",
    "The opt-out limits future training on AI inputs and outputs under §J.3",
    "The fork survives account closure"],
  rules:[
    rule([1],6,"§D.4 · Summary — GitHub’s license for your code includes permission to train AI models."),
    rule([6,3,5],7,"§D.3 · “These licenses end when you remove Your Content, unless other Users have forked it.”"),
    rule([2],8,"§J.3 · Summary — An individual’s opt-out covers future use of AI inputs and outputs for training. It leaves the §D.4 license unchanged."),
    rule([4,-5],9,"§M.2 · Summary — When you close your account, GitHub leaves content forked by other users in place."),
    rule([9],-5,"Example assumption · Only a fork made by another user before removal can survive account closure.","scope")
  ],given:[1,2,3,4,5],ask:7,unresolved:[]
};

// Only inputs and editable alternatives live here. Results come from the
// same server and checker used for an unfamiliar document.
export const policyExamples:Record<"school"|"plan"|"github",PolicyCase>={
  github:{title:"GitHub forks",question:"Does deleting my repo end GitHub’s license to train AI on my code?",
    origin:"Example",model:github,
    sourceLink:{label:"GitHub Terms of Service",url:"https://docs.github.com/en/site-policy/github-terms/github-terms-of-service"},
    note:"Prepared interpretation for a public repo on a personal account with no separate license. This checks permission under §D.4. It cannot establish whether training occurred.",
    suggestion:{action:"Add a fork",explain:"Suppose another developer forked your repo before you deleted it. Their copy still exists.",
      factChange:{title:"What if someone forked it?",changedTitle:"One fork remains",
        detail:"The fork triggers the §D.3 exception. Deletion no longer guarantees the license ended. The AI opt-out and account closure don’t resolve that question."},
      model:{...github,given:github.given.map(n=>n===5?-5:n)}}},
  school:{title:"School privacy",question:"",model:school,origin:"Example",
    note:"One decision, one guardian and one notice. A decision is either final or preliminary.",
    suggestion:{action:"Try the exception",explain:exception,model:repaired}},
  plan:{title:"Pro to Plus",question:"Will I keep Chat if I switch from Pro to Plus?",model:plan,origin:"Example",
    note:"The change takes effect on the same account. The question is about Chat after the switch.",
    suggestion:{action:"Remove §5",explain:"What if the policy never says whether your registration stays active?",model:{
      ...plan,rules:plan.rules.filter(r=>r.then!==5)
    }}}
};
