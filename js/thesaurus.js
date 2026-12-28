/* A bundled thesaurus of words students lean on too often, so Words works offline.
   Line format: word|part of speech|synonyms|opposites. In synonyms, *word is common and ~word is rare
   (it may read as forced); unmarked words sit in between. Written for Termline. */
(function (TL) {
  const DATA = `
important|adj|*key,*major,*significant,*main,*central,crucial,vital,essential,fundamental,pivotal,~salient,~paramount|minor,trivial,unimportant
show|v|*reveal,*display,*present,*prove,demonstrate,indicate,illustrate,suggest,highlight,~evince,~manifest|hide,conceal,obscure
use|v|*apply,*employ,*draw on,exploit,utilise,harness,adopt,~deploy,~avail oneself of|ignore,abandon
big|adj|*large,*great,*huge,*major,vast,substantial,considerable,extensive,sizeable,~immense,~colossal|small,minor,slight
small|adj|*little,*minor,*slight,modest,limited,marginal,negligible,~meagre,~diminutive|large,major,substantial
good|adj|*strong,*sound,*effective,*useful,valuable,solid,favourable,beneficial,worthwhile,~commendable,~exemplary|poor,weak,flawed
bad|adj|*poor,*weak,*harmful,*serious,flawed,damaging,adverse,detrimental,inadequate,~deleterious,~pernicious|good,beneficial,sound
many|adj|*numerous,*several,*various,countless,a wide range of,multiple,a host of,~myriad,~manifold|few,little
help|v|*support,*aid,*assist,*enable,*improve,facilitate,contribute to,boost,~bolster,~abet|hinder,obstruct,hamper
change|v|*alter,*shift,*adjust,*modify,*transform,adapt,revise,amend,convert,~metamorphose|keep,preserve,maintain
change|n|*shift,*move,*development,*reform,alteration,transition,adjustment,transformation,variation,~flux|continuity,stability
think|v|*believe,*consider,*argue,*suggest,suppose,reckon,maintain,contend,assume,~posit,~opine|doubt,reject
say|v|*state,*argue,*claim,*suggest,*note,assert,maintain,contend,remark,observe,~aver,~opine|deny,withhold
very|adv|*highly,*extremely,*particularly,*especially,remarkably,exceptionally,considerably,notably,~exceedingly|slightly,barely
also|adv|*too,*as well,in addition,furthermore,moreover,additionally,likewise,~besides|
however|adv|*but,*yet,*still,nevertheless,nonetheless,even so,that said,on the other hand,~notwithstanding|
because|adv|*since,*as,due to,owing to,given that,in view of,on account of,~inasmuch as|
so|adv|*therefore,*thus,*hence,as a result,consequently,accordingly,for this reason,~ergo|
cause|v|*lead to,*create,*produce,*bring about,result in,trigger,provoke,generate,give rise to,~engender,~precipitate|prevent,stop
effect|n|*result,*impact,*outcome,*consequence,influence,repercussion,implication,~ramification|cause,origin
problem|n|*issue,*difficulty,*challenge,*concern,obstacle,setback,complication,flaw,~predicament,~quandary|solution,answer,advantage
idea|n|*concept,*view,*theory,*notion,*thought,principle,belief,proposal,hypothesis,~conception|
get|v|*gain,*obtain,*receive,*achieve,acquire,earn,secure,attain,~procure|lose,give
give|v|*provide,*offer,*supply,*grant,present,award,contribute,~bestow,~confer|take,withhold,receive
make|v|*create,*produce,*build,*form,construct,generate,develop,establish,~fashion|destroy,dismantle
look at|v|*examine,*study,*consider,*explore,analyse,investigate,review,assess,scrutinise,~peruse|ignore,overlook
find|v|*discover,*identify,*locate,*learn,uncover,detect,establish,determine,~ascertain|lose,miss
increase|v|*rise,*grow,*raise,*boost,expand,extend,intensify,escalate,amplify,~augment|decrease,reduce,decline
decrease|v|*fall,*drop,*reduce,*decline,*cut,lessen,diminish,shrink,lower,~dwindle,~abate|increase,rise,grow
clear|adj|*obvious,*plain,*evident,*simple,apparent,distinct,explicit,straightforward,~lucid,~manifest|unclear,vague,ambiguous
hard|adj|*difficult,*tough,*demanding,*complex,challenging,arduous,strenuous,taxing,~onerous,~gruelling|easy,simple
easy|adj|*simple,*straightforward,*clear,effortless,manageable,uncomplicated,painless,~facile|hard,difficult
different|adj|*distinct,*separate,*varied,*various,diverse,contrasting,unlike,dissimilar,~disparate|similar,alike,identical
similar|adj|*alike,*comparable,*related,*like,parallel,akin,equivalent,analogous,~kindred|different,distinct
interesting|adj|*engaging,*striking,*notable,*compelling,intriguing,fascinating,thought-provoking,remarkable,~absorbing|dull,boring
problematic|adj|*difficult,*troubling,*flawed,questionable,doubtful,contentious,~fraught|straightforward,sound
argue|v|*claim,*contend,*maintain,*suggest,assert,reason,hold,insist,~posit|concede,deny
explain|v|*describe,*clarify,*account for,*set out,illustrate,interpret,justify,define,~elucidate,~expound|confuse,obscure
describe|v|*explain,*portray,*present,*outline,depict,characterise,detail,report,~delineate|
improve|v|*better,*enhance,*develop,*strengthen,refine,upgrade,advance,boost,~ameliorate|worsen,weaken
affect|v|*influence,*shape,*change,*alter,impact,act on,sway,determine,~bear upon|
need|v|*require,*call for,*demand,*depend on,rely on,necessitate,lack,~entail|have,possess
need|n|*demand,*requirement,*necessity,call,want,lack,shortage,~exigency|surplus
whole|adj|*entire,*complete,*full,*total,undivided,intact,comprehensive,~integral|partial,incomplete
main|adj|*chief,*principal,*central,*key,*major,primary,leading,dominant,foremost,~cardinal|minor,secondary
start|v|*begin,*launch,*open,*set up,commence,initiate,establish,embark on,~inaugurate|end,finish,stop
end|v|*finish,*stop,*close,*complete,conclude,terminate,cease,wrap up,~culminate|begin,start
fast|adj|*quick,*rapid,*swift,*speedy,brisk,prompt,hasty,~expeditious|slow,gradual
slow|adj|*gradual,*steady,*sluggish,unhurried,leisurely,delayed,~ponderous|fast,quick,rapid
often|adv|*frequently,*regularly,*commonly,*usually,repeatedly,routinely,~oftentimes|rarely,seldom
maybe|adv|*perhaps,*possibly,*potentially,conceivably,~perchance|certainly,definitely
true|adj|*accurate,*correct,*right,*valid,factual,genuine,sound,~veracious|false,wrong,inaccurate
wrong|adj|*incorrect,*mistaken,*false,*inaccurate,flawed,erroneous,unfounded,~fallacious|right,correct,accurate
new|adj|*recent,*modern,*fresh,*novel,current,original,innovative,emerging,~nascent|old,outdated,traditional
old|adj|*former,*earlier,*past,*traditional,ancient,outdated,established,~antiquated,~archaic|new,modern,recent
strong|adj|*powerful,*robust,*firm,*solid,compelling,convincing,forceful,sturdy,~cogent|weak,feeble
weak|adj|*poor,*limited,*fragile,*unconvincing,feeble,flimsy,inadequate,~tenuous|strong,robust
part|n|*section,*element,*aspect,*component,piece,portion,segment,feature,~facet|whole
way|n|*method,*approach,*means,*manner,technique,process,procedure,strategy,~modus operandi|
thing|n|*factor,*element,*aspect,*feature,*point,issue,matter,detail,object,item|
lots of|adj|*many,*much,*plenty of,a great deal of,numerous,a large number of,~an abundance of|few,little
basically|adv|*essentially,*mainly,*fundamentally,in short,in essence,at heart,~in effect|
really|adv|*truly,*genuinely,*indeed,*actually,certainly,undoubtedly,~verily|
happen|v|*occur,*take place,*arise,*result,emerge,develop,unfold,~transpire,~befall|
keep|v|*maintain,*retain,*preserve,*hold,sustain,conserve,continue,~uphold|lose,abandon,change
try|v|*attempt,*aim,*seek,*strive,endeavour,undertake,test,~essay|give up,abandon
want|v|*wish,*desire,*seek,*hope,aim,intend,aspire,crave,~covet|reject,refuse
understand|v|*grasp,*see,*follow,*know,comprehend,recognise,appreciate,interpret,~fathom|misunderstand,misread
support|v|*back,*endorse,*uphold,*reinforce,confirm,corroborate,sustain,justify,~bolster,~substantiate|contradict,undermine,oppose
oppose|v|*resist,*challenge,*reject,*counter,contest,dispute,object to,~gainsay|support,back,endorse
result|n|*outcome,*effect,*consequence,*finding,product,upshot,conclusion,~corollary|cause,origin
reason|n|*cause,*basis,*grounds,*motive,explanation,justification,rationale,~impetus|result,effect
example|n|*instance,*case,*illustration,*sample,model,specimen,precedent,~exemplar|
evidence|n|*proof,*data,*support,*findings,confirmation,documentation,testimony,~corroboration|disproof
clearly|adv|*plainly,*obviously,*evidently,*distinctly,explicitly,unmistakably,undeniably,~patently|vaguely,unclearly
significant|adj|*important,*major,*notable,*considerable,meaningful,substantial,marked,striking,~momentous|minor,insignificant
overall|adv|*in general,*on the whole,*broadly,in all,altogether,generally,~by and large|
conclude|v|*decide,*judge,*find,*end,infer,deduce,determine,establish,~surmise|begin,start
suggest|v|*propose,*indicate,*imply,*recommend,hint,point to,signal,~intimate|
analyse|v|*examine,*study,*evaluate,*assess,investigate,break down,interpret,dissect,~scrutinise|
create|v|*make,*build,*form,*produce,generate,develop,design,establish,~engender|destroy
include|v|*contain,*cover,*involve,*hold,incorporate,comprise,encompass,~embrace|exclude,omit
remove|v|*take away,*cut,*delete,*eliminate,withdraw,extract,discard,~expunge|add,insert,include
happy|adj|*glad,*pleased,*content,*cheerful,delighted,satisfied,joyful,~elated,~jubilant|sad,unhappy
sad|adj|*unhappy,*upset,*down,sorrowful,miserable,dejected,gloomy,~melancholy,~despondent|happy,cheerful
beautiful|adj|*lovely,*attractive,*striking,elegant,graceful,stunning,picturesque,~exquisite|ugly,plain
angry|adj|*cross,*annoyed,*furious,irritated,indignant,outraged,~irate,~incensed|calm,pleased
walk|v|*stroll,*wander,*march,*stride,amble,step,pace,trudge,~saunter,~traipse|run,ride
look|v|*see,*watch,*view,*observe,glance,gaze,stare,peer,~behold|ignore,overlook
deal with|v|*handle,*manage,*address,*tackle,cope with,approach,treat,resolve|avoid,ignore
point out|v|*note,*highlight,*indicate,*stress,emphasise,observe,mention,~underscore|
believe|v|*think,*hold,*accept,*trust,maintain,consider,suppose,~deem|doubt,disbelieve
rise|v|*increase,*grow,*climb,*go up,mount,soar,surge,~escalate|fall,drop,decline
fall|v|*drop,*decline,*decrease,*sink,plunge,slump,dip,~plummet|rise,climb
early|adj|*first,*initial,*premature,*prompt,advance,original,~preliminary|late,final
late|adj|*final,*delayed,*overdue,belated,tardy,last|early,prompt
`;
  const idx = new Map();
  DATA.trim().split('\n').forEach(line => {
    const [w, pos, syn, ant] = line.split('|');
    const entry = { word: w, pos, syn: syn.split(',').filter(Boolean).map(s => ({ word: s.replace(/^[*~]/, ''), band: s[0] === '*' ? 'common' : s[0] === '~' ? 'rare' : '' })), ant: (ant || '').split(',').filter(Boolean) };
    (idx.get(w) || idx.set(w, []).get(w)).push(entry);
  });
  /* Exact headword first; otherwise every entry that lists the word as a synonym. */
  function lookup(q) {
    q = String(q || '').trim().toLowerCase();
    if (idx.has(q)) return { exact: true, entries: idx.get(q) };
    const stem = q.replace(/(ing|ed|es|s|ly)$/, '');
    for (const k of [stem, stem + 'e']) if (k.length > 2 && idx.has(k)) return { exact: true, entries: idx.get(k), from: k };
    const via = [];
    idx.forEach(list => list.forEach(e => { if (e.syn.some(s => s.word === q)) via.push(e); }));
    return { exact: false, entries: via };
  }
  const suggest = (prefix) => { prefix = prefix.toLowerCase(); return [...idx.keys()].filter(k => k.startsWith(prefix)).slice(0, 8); };
  TL.thesaurus = { lookup, suggest, size: idx.size };
})(window.TL = window.TL || {});
