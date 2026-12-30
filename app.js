/* IronLog 0.3.3 – local-first workout tracker */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-'+Date.now()+'-'+Math.random().toString(16).slice(2));
const localISODate = (date=new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const todayISO = () => localISODate();
const sessionDate = s => localISODate(new Date(s.startedAt));
const displayWeight = kgValue => state.settings.unit==='lb' ? Number(kgValue||0)*2.2046226218 : Number(kgValue||0);
const storedWeight = shownValue => state.settings.unit==='lb' ? Number(shownValue||0)/2.2046226218 : Number(shownValue||0);
const locale = () => state?.settings?.appLanguage==='en'?'en-US':'de-DE';
const fmtDate = (iso,opts={day:'2-digit',month:'short',year:'numeric'}) => new Date(iso+'T12:00:00').toLocaleDateString(locale(),opts);
const fmtNum = n => new Intl.NumberFormat(locale(),{maximumFractionDigits:1}).format(n||0);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kg = n => `${fmtNum(displayWeight(n))} ${state?.settings?.unit||'kg'}`;
let exerciseNameMap = {};
async function loadExerciseNames(){try{const r=await fetch('./exercise-names.xml');if(!r.ok)throw new Error('HTTP '+r.status);const xml=new DOMParser().parseFromString(await r.text(),'application/xml');if(xml.querySelector('parsererror'))throw new Error('Ungültige XML-Datei');xml.querySelectorAll('exercise').forEach(node=>{const id=node.getAttribute('id');if(id)exerciseNameMap[id]={de:node.querySelector('de')?.textContent||'',en:node.querySelector('en')?.textContent||''}})}catch(e){console.warn('Übungsnamen-Datei nicht geladen; integrierte Namen werden verwendet.',e)}}
const baseExercises = [
['Bankdrücken','Bench Press','Brust','Freihantel','Langhantel','Bilateral'],
['Schrägbankdrücken Kurzhantel','Incline Dumbbell Press','Brust','Freihantel','Kurzhanteln','Bilateral'],
['Brustpresse','Chest Press','Brust','Maschine','Brustpresse','Bilateral'],
['Butterfly','Pec Deck Fly','Brust','Maschine','Butterfly-Maschine','Bilateral'],
['Kabel-Flys','Cable Fly','Brust','Kabelzug','Kabelzug','Bilateral'],
['Liegestütze','Push-up','Brust','Körpergewicht','Körpergewicht','Bilateral'],
['Klimmzüge','Pull-up','Rücken','Körpergewicht','Klimmzugstange','Bilateral'],
['Latzug breit','Wide-Grip Lat Pulldown','Rücken','Maschine','Latzug','Bilateral'],
['Rudern sitzend','Seated Cable Row','Rücken','Kabelzug','Kabelzug','Bilateral'],
['Langhantelrudern','Barbell Row','Rücken','Freihantel','Langhantel','Bilateral'],
['Einarmiges Kurzhantelrudern','Single-Arm Dumbbell Row','Rücken','Freihantel','Kurzhantel','Unilateral'],
['Face Pulls','Face Pull','Schultern','Kabelzug','Kabelzug','Bilateral'],
['Schulterdrücken Maschine','Machine Shoulder Press','Schultern','Maschine','Schulterpresse','Bilateral'],
['Schulterdrücken Kurzhantel','Dumbbell Shoulder Press','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Seitheben','Lateral Raise','Schultern','Freihantel','Kurzhanteln','Unilateral'],
['Reverse Butterfly','Reverse Pec Deck','Schultern','Maschine','Butterfly reverse','Bilateral'],
['Bizepscurls','Biceps Curl','Bizeps','Freihantel','Kurzhanteln','Bilateral'],
['Hammercurls','Hammer Curl','Bizeps','Freihantel','Kurzhanteln','Bilateral'],
['Trizepsdrücken Kabel','Cable Triceps Pushdown','Trizeps','Kabelzug','Kabelzug','Bilateral'],
['Trizeps Overhead Kabel','Overhead Cable Triceps Extension','Trizeps','Kabelzug','Kabelzug','Bilateral'],
['Kniebeugen','Barbell Squat','Beine','Freihantel','Langhantel','Bilateral'],
['Beinpresse','Leg Press','Beine','Maschine','Beinpresse','Bilateral'],
['Beinstrecker','Leg Extension','Beine','Maschine','Beinstrecker','Bilateral'],
['Beinbeuger sitzend','Seated Leg Curl','Beine','Maschine','Beinbeuger','Bilateral'],
['Rumänisches Kreuzheben','Romanian Deadlift','Beine','Freihantel','Langhantel','Bilateral'],
['Bulgarian Split Squat','Bulgarian Split Squat','Beine','Freihantel','Kurzhanteln','Unilateral'],
['Wadenheben stehend','Standing Calf Raise','Waden','Maschine','Wadenmaschine','Bilateral'],
['Hip Thrust','Hip Thrust','Gesäß','Freihantel','Langhantel','Bilateral'],
['Plank','Plank','Bauch','Körpergewicht','Körpergewicht','Bilateral'],
['Crunches Kabel','Cable Crunch','Bauch','Kabelzug','Kabelzug','Bilateral'],
['Hanging Leg Raises','Hanging Leg Raise','Bauch','Körpergewicht','Klimmzugstange','Bilateral'],
['Einarmiges Seitheben Kabel','Single-Arm Cable Lateral Raise','Schultern','Kabelzug','Kabelzug','Unilateral'],
['Einbeinige Beinpresse','Single-Leg Press','Beine','Maschine','Beinpresse','Unilateral'],
['Dips','Dip','Trizeps','Körpergewicht','Dip-Barren','Bilateral'],
['Kreuzheben','Deadlift','Rücken','Freihantel','Langhantel','Bilateral'],
['Frontkniebeugen','Front Squat','Beine','Freihantel','Langhantel','Bilateral'],
['Hackenschmidt-Kniebeugen','Hack Squat','Beine','Maschine','Hackenschmidt-Maschine','Bilateral'],
['Smith-Machine-Kniebeugen','Smith Machine Squat','Beine','Maschine','Multipresse','Bilateral'],
['Beinstrecker einbeinig','Single-Leg Extension','Beine','Maschine','Beinstrecker','Unilateral'],
['Beinbeuger liegend','Lying Leg Curl','Beine','Maschine','Beinbeuger','Bilateral'],
['Glute Kickback','Glute Kickback','Gesäß','Maschine','Kickback-Maschine','Unilateral'],
['Abduktorenmaschine','Hip Abduction','Gesäß','Maschine','Abduktorenmaschine','Bilateral'],
['Adduktorenmaschine','Hip Adduction','Beine','Maschine','Adduktorenmaschine','Bilateral'],
['Good Mornings','Good Morning','Rücken','Freihantel','Langhantel','Bilateral'],
['Rückenstrecker','Back Extension','Rücken','Körpergewicht','Rückenstreckerbank','Bilateral'],
['Assistierte Klimmzüge','Assisted Pull-up','Rücken','Maschine','Klimmzugmaschine','Bilateral'],
['Brustgestütztes Rudern','Chest-Supported Row','Rücken','Maschine','Rudergerät','Bilateral'],
['T-Bar Rudern','T-Bar Row','Rücken','Freihantel','T-Bar','Bilateral'],
['Latzug eng','Close-Grip Lat Pulldown','Rücken','Kabelzug','Latzug','Bilateral'],
['Pullover Kabel','Cable Pullover','Rücken','Kabelzug','Kabelzug','Bilateral'],
['Scottcurls','Preacher Curl','Bizeps','Maschine','Scottbank','Bilateral'],
['Konzentrationscurls','Concentration Curl','Bizeps','Freihantel','Kurzhantel','Unilateral'],
['Kabelcurls einarmig','Single-Arm Cable Curl','Bizeps','Kabelzug','Kabelzug','Unilateral'],
['Skull Crusher','Lying Triceps Extension','Trizeps','Freihantel','SZ-Stange','Bilateral'],
['Enges Bankdrücken','Close-Grip Bench Press','Trizeps','Freihantel','Langhantel','Bilateral'],
['Trizepsdrücken Kurzhantel über Kopf','Overhead Dumbbell Triceps Extension','Trizeps','Freihantel','Kurzhantel','Bilateral'],
['Frontheben','Front Raise','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Reverse Cable Fly','Reverse Cable Fly','Schultern','Kabelzug','Kabelzug','Bilateral'],
['Arnold Press','Arnold Press','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Aufrechtes Rudern','Upright Row','Schultern','Freihantel','Langhantel','Bilateral'],
['Erhöhte Liegestütze','Incline Push-up','Brust','Körpergewicht','Bank','Bilateral'],
['Liegestütze mit Zusatzgewicht','Weighted Push-up','Brust','Körpergewicht','Gewichtsscheibe','Bilateral'],
['Hängendes Knieheben','Hanging Knee Raise','Bauch','Körpergewicht','Klimmzugstange','Bilateral'],
['Reverse Crunch','Reverse Crunch','Bauch','Körpergewicht','Körpergewicht','Bilateral'],
['Ab Wheel Rollout','Ab Wheel Rollout','Bauch','Körpergewicht','Ab Wheel','Bilateral'],
['Russian Twists','Russian Twist','Bauch','Freihantel','Gewichtsscheibe','Bilateral'],
['Seitstütz','Side Plank','Bauch','Körpergewicht','Körpergewicht','Unilateral'],
['Farmer Walk','Farmer Carry','Ganzkörper','Freihantel','Kurzhanteln','Bilateral']
].map((x,i)=>({id:'ex-'+(i+1),de:x[0],en:x[1],muscle:x[2],type:x[3],equipment:x[4],side:x[5],weightMode:['Körpergewicht','Körpergewicht + Zusatzgewicht','Körpergewicht − Unterstützung'].includes(x[3])?'bodyweight':'external',description:'Kontrollierte Bewegung, stabiler Rumpf und sauberer Bewegungsumfang.'}));

const extraExercises = [
// Hammer Strength / plate-loaded and selectorized machines
['HS Iso-Lateral Brustpresse','HS Iso-Lateral Chest Press','Brust','Maschine','Hammer Strength Iso-Lateral Chest Press','Bilateral'],
['HS Iso-Lateral Schrägbankdrücken','HS Iso-Lateral Incline Press','Brust','Maschine','Hammer Strength Incline Press','Bilateral'],
['HS Iso-Lateral Negativdrücken','HS Iso-Lateral Decline Press','Brust','Maschine','Hammer Strength Decline Press','Bilateral'],
['HS MTS Brustpresse','HS MTS Chest Press','Brust','Maschine','Hammer Strength MTS Chest Press','Bilateral'],
['HS Iso-Lateral High Row','HS Iso-Lateral High Row','Rücken','Maschine','Hammer Strength High Row','Bilateral'],
['HS Iso-Lateral Low Row','HS Iso-Lateral Low Row','Rücken','Maschine','Hammer Strength Low Row','Bilateral'],
['HS Iso-Lateral Front Lat Pulldown','HS Iso-Lateral Front Lat Pulldown','Rücken','Maschine','Hammer Strength Front Lat Pulldown','Bilateral'],
['HS Iso-Lateral D.Y. Row','HS Iso-Lateral D.Y. Row','Rücken','Maschine','Hammer Strength D.Y. Row','Bilateral'],
['HS Iso-Lateral Schulterdrücken','HS Iso-Lateral Shoulder Press','Schultern','Maschine','Hammer Strength Shoulder Press','Bilateral'],
['HS MTS Seitheben','HS MTS Lateral Raise','Schultern','Maschine','Hammer Strength MTS Lateral Raise','Bilateral'],
['HS V-Squat','HS V-Squat','Beine','Maschine','Hammer Strength V-Squat','Bilateral'],
['HS Linear Leg Press','HS Linear Leg Press','Beine','Maschine','Hammer Strength Linear Leg Press','Bilateral'],
['HS Hack Squat','HS Hack Squat','Beine','Maschine','Hammer Strength Hack Squat','Bilateral'],
['HS Iso-Lateral Beinstrecker','HS Iso-Lateral Leg Extension','Beine','Maschine','Hammer Strength Leg Extension','Bilateral'],
['HS Iso-Lateral Beinbeuger sitzend','HS Iso-Lateral Seated Leg Curl','Beine','Maschine','Hammer Strength Seated Leg Curl','Bilateral'],
['HS Kneeling Leg Curl','HS Kneeling Leg Curl','Beine','Maschine','Hammer Strength Kneeling Leg Curl','Unilateral'],
['HS Glute Drive','HS Glute Drive','Gesäß','Maschine','Hammer Strength Glute Drive','Bilateral'],
['HS Hip Abductor','HS Hip Abductor','Gesäß','Maschine','Hammer Strength Hip Abductor','Bilateral'],
['HS Bizepscurls','HS Biceps Curl','Bizeps','Maschine','Hammer Strength Biceps Curl','Bilateral'],
['HS Trizeps Extension','HS Triceps Extension','Trizeps','Maschine','Hammer Strength Triceps Extension','Bilateral'],
['HS Seated Dip','HS Seated Dip','Trizeps','Maschine','Hammer Strength Seated Dip','Bilateral'],
['HS Standing Calf Raise','HS Standing Calf Raise','Waden','Maschine','Hammer Strength Calf Raise','Bilateral'],
['HS Select Bauchmaschine','HS Select Abdominal','Bauch','Maschine','Hammer Strength Abdominal','Bilateral'],
['HS Select Rückenstrecker','HS Select Back Extension','Rücken','Maschine','Hammer Strength Back Extension','Bilateral'],
['HS Iso-Lateral Incline Row','HS Iso-Lateral Incline Row','Rücken','Maschine','Hammer Strength Incline Row','Bilateral'],
// Other machines
['Brustpresse konvergierend','Converging Chest Press','Brust','Maschine','Konvergierende Brustpresse','Bilateral'],
['Schrägbank-Brustpresse Maschine','Incline Chest Press Machine','Brust','Maschine','Schrägbank-Brustpresse','Bilateral'],
['Kabelüberzüge Maschine','Machine Pullover','Rücken','Maschine','Pullover-Maschine','Bilateral'],
['Ruderzug Maschine eng','Close-Grip Machine Row','Rücken','Maschine','Rudergerät mit engem Griff','Bilateral'],
['Ruderzug Maschine breit','Wide-Grip Machine Row','Rücken','Maschine','Rudergerät mit breitem Griff','Bilateral'],
['Latzug neutral','Neutral-Grip Lat Pulldown','Rücken','Maschine','Latzug mit Parallelgriff','Bilateral'],
['Latzug einarmig','Single-Arm Lat Pulldown','Rücken','Maschine','Einarmiger Latzug','Unilateral'],
['Reverse Hyperextension','Reverse Hyperextension','Gesäß','Maschine','Reverse-Hyper-Maschine','Bilateral'],
['Pendulum Squat','Pendulum Squat','Beine','Maschine','Pendulum-Squat-Maschine','Bilateral'],
['Belt Squat','Belt Squat','Beine','Maschine','Belt-Squat-Maschine','Bilateral'],
['Sissy Squat Maschine','Machine Sissy Squat','Beine','Maschine','Sissy-Squat-Maschine','Bilateral'],
['Wadenheben sitzend','Seated Calf Raise','Waden','Maschine','Sitzende Wadenmaschine','Bilateral'],
['Wadenheben an der Beinpresse','Leg Press Calf Raise','Waden','Maschine','Beinpresse','Bilateral'],
['Brustgestütztes T-Bar Rudern','Chest-Supported T-Bar Row','Rücken','Maschine','T-Bar-Rudergerät','Bilateral'],
['Schulterdrücken plate-loaded','Plate-Loaded Shoulder Press','Schultern','Maschine','Plate-Loaded Schulterpresse','Bilateral'],
// Cable exercises
['Kabel-Flys von unten','Low-to-High Cable Fly','Brust','Kabelzug','Kabelzug tief','Bilateral'],
['Kabel-Flys von oben','High-to-Low Cable Fly','Brust','Kabelzug','Kabelzug hoch','Bilateral'],
['Einarmiges Kabel-Bankdrücken','Single-Arm Cable Press','Brust','Kabelzug','Einarmiger Kabelzug','Unilateral'],
['Kabelrudern einarmig','Single-Arm Cable Row','Rücken','Kabelzug','Kabelzug','Unilateral'],
['Kabelrudern breit','Wide-Grip Cable Row','Rücken','Kabelzug','Breiter Griff am Kabelzug','Bilateral'],
['Kabelrudern mit V-Griff','V-Grip Cable Row','Rücken','Kabelzug','V-Griff am Kabelzug','Bilateral'],
['Kniender Latzug','Kneeling Lat Pulldown','Rücken','Kabelzug','Kabelzug','Bilateral'],
['Straight-Arm Pulldown','Straight-Arm Pulldown','Rücken','Kabelzug','Kabelzug','Bilateral'],
['Kabel-Seitheben hinter dem Körper','Behind-the-Body Cable Lateral Raise','Schultern','Kabelzug','Tiefer Kabelzug','Unilateral'],
['Kabel-Frontheben','Cable Front Raise','Schultern','Kabelzug','Tiefer Kabelzug','Unilateral'],
['Kabel-Außenrotation','Cable External Rotation','Schultern','Kabelzug','Kabelzug','Unilateral'],
['Kabel-Innenrotation','Cable Internal Rotation','Schultern','Kabelzug','Kabelzug','Unilateral'],
['Bayesian Curls','Bayesian Cable Curl','Bizeps','Kabelzug','Kabelzug hinter dem Körper','Unilateral'],
['Kabelcurls mit SZ-Griff','EZ-Bar Cable Curl','Bizeps','Kabelzug','SZ-Griff am Kabelzug','Bilateral'],
['Kabelcurls von oben','High Cable Curl','Bizeps','Kabelzug','Doppelseilzug','Bilateral'],
['Trizepsdrücken einarmig','Single-Arm Cable Pushdown','Trizeps','Kabelzug','Kabelzug','Unilateral'],
['Trizepsdrücken mit V-Griff','V-Bar Pushdown','Trizeps','Kabelzug','V-Griff am Kabelzug','Bilateral'],
['Trizepsdrücken über Kopf einarmig','Single-Arm Overhead Cable Extension','Trizeps','Kabelzug','Kabelzug','Unilateral'],
['Cable Woodchopper','Cable Woodchop','Bauch','Kabelzug','Kabelzug','Unilateral'],
['Pallof Press','Pallof Press','Bauch','Kabelzug','Kabelzug','Unilateral'],
['Kabel-Crunch kniend','Kneeling Cable Crunch','Bauch','Kabelzug','Kabelzug','Bilateral'],
// Free weights
['Kurzhantel-Bankdrücken','Dumbbell Bench Press','Brust','Freihantel','Kurzhanteln','Bilateral'],
['Negativbankdrücken Langhantel','Decline Barbell Bench Press','Brust','Freihantel','Langhantel','Bilateral'],
['Negativbankdrücken Kurzhantel','Decline Dumbbell Press','Brust','Freihantel','Kurzhanteln','Bilateral'],
['Kurzhantel-Flys','Dumbbell Fly','Brust','Freihantel','Kurzhanteln','Bilateral'],
['Pullover Kurzhantel','Dumbbell Pullover','Brust','Freihantel','Kurzhantel','Bilateral'],
['Pendlay Row','Pendlay Row','Rücken','Freihantel','Langhantel','Bilateral'],
['Yates Row','Yates Row','Rücken','Freihantel','Langhantel','Bilateral'],
['Meadows Row','Meadows Row','Rücken','Freihantel','Landmine / Langhantel','Unilateral'],
['Kurzhantel-Pullover','Dumbbell Pullover','Rücken','Freihantel','Kurzhantel','Bilateral'],
['Shrugs Langhantel','Barbell Shrug','Schultern','Freihantel','Langhantel','Bilateral'],
['Shrugs Kurzhantel','Dumbbell Shrug','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Seitheben vorgebeugt','Bent-Over Lateral Raise','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Seitheben sitzend','Seated Lateral Raise','Schultern','Freihantel','Kurzhanteln','Bilateral'],
['Zottman Curls','Zottman Curl','Bizeps','Freihantel','Kurzhanteln','Bilateral'],
['Reverse Curls Langhantel','Barbell Reverse Curl','Unterarme','Freihantel','Langhantel','Bilateral'],
['Wrist Curls','Wrist Curl','Unterarme','Freihantel','Langhantel','Bilateral'],
['Reverse Wrist Curls','Reverse Wrist Curl','Unterarme','Freihantel','Langhantel','Bilateral'],
['JM Press','JM Press','Trizeps','Freihantel','Langhantel','Bilateral'],
['French Press Kurzhantel','Dumbbell French Press','Trizeps','Freihantel','Kurzhantel','Bilateral'],
['Ausfallschritte Langhantel','Barbell Lunge','Beine','Freihantel','Langhantel','Unilateral'],
['Walking Lunges','Walking Lunge','Beine','Freihantel','Kurzhanteln','Unilateral'],
['Step-ups Kurzhantel','Dumbbell Step-Up','Beine','Freihantel','Kurzhanteln','Unilateral'],
['Sumo-Kreuzheben','Sumo Deadlift','Beine','Freihantel','Langhantel','Bilateral'],
['Kreuzheben mit gestreckten Beinen','Stiff-Leg Deadlift','Beine','Freihantel','Langhantel','Bilateral'],
['Good Morning sitzend','Seated Good Morning','Beine','Freihantel','Langhantel','Bilateral'],
['Goblet Squat','Goblet Squat','Beine','Freihantel','Kurzhantel','Bilateral'],
['Overhead Squat','Overhead Squat','Beine','Freihantel','Langhantel','Bilateral'],
['Front-Foot Elevated Split Squat','Front-Foot Elevated Split Squat','Beine','Freihantel','Kurzhanteln','Unilateral'],
['Single-Leg Romanian Deadlift','Single-Leg Romanian Deadlift','Beine','Freihantel','Kurzhantel','Unilateral'],
['Glute Bridge Langhantel','Barbell Glute Bridge','Gesäß','Freihantel','Langhantel','Bilateral'],
['Hip Thrust einbeinig','Single-Leg Hip Thrust','Gesäß','Körpergewicht','Körpergewicht','Unilateral'],
['Donkey Calf Raise','Donkey Calf Raise','Waden','Freihantel','Wadenmaschine','Bilateral'],
// Bodyweight / athletic
['Chin-ups','Chin-up','Rücken','Körpergewicht','Klimmzugstange','Bilateral'],
['Klimmzüge neutral','Neutral-Grip Pull-up','Rücken','Körpergewicht','Parallelgriffe','Bilateral'],
['Klimmzüge assistiert neutral','Assisted Neutral-Grip Pull-up','Rücken','Maschine','Klimmzugmaschine','Bilateral'],
['Enge Liegestütze','Close-Grip Push-up','Trizeps','Körpergewicht','Körpergewicht','Bilateral'],
['Pike Push-up','Pike Push-up','Schultern','Körpergewicht','Körpergewicht','Bilateral'],
['Handstand-Liegestütze','Handstand Push-up','Schultern','Körpergewicht','Körpergewicht','Bilateral'],
['Inverted Rows','Inverted Row','Rücken','Körpergewicht','Langhantel / TRX','Bilateral'],
['Nordic Hamstring Curl','Nordic Hamstring Curl','Beine','Körpergewicht','Nordic-Hamstring-Halter','Bilateral'],
['Glute Ham Raise','Glute-Ham Raise','Beine','Körpergewicht','GHD-Bank','Bilateral'],
['Reverse Nordic Curl','Reverse Nordic Curl','Beine','Körpergewicht','Körpergewicht','Bilateral'],
['Copenhagen Plank','Copenhagen Plank','Bauch','Körpergewicht','Bank','Unilateral'],
['Dead Bug','Dead Bug','Bauch','Körpergewicht','Körpergewicht','Bilateral'],
['Bird Dog','Bird Dog','Rücken','Körpergewicht','Körpergewicht','Unilateral'],
['Hollow Body Hold','Hollow Body Hold','Bauch','Körpergewicht','Körpergewicht','Bilateral'],
['Mountain Climbers','Mountain Climber','Bauch','Körpergewicht','Körpergewicht','Bilateral'],
['Burpees','Burpee','Ganzkörper','Körpergewicht','Körpergewicht','Bilateral'],
['Box Jumps','Box Jump','Beine','Körpergewicht','Plyo-Box','Bilateral'],
['Kettlebell Swing','Kettlebell Swing','Gesäß','Freihantel','Kettlebell','Bilateral'],
['Kettlebell Goblet Squat','Kettlebell Goblet Squat','Beine','Freihantel','Kettlebell','Bilateral'],
['Turkish Get-Up','Turkish Get-Up','Ganzkörper','Freihantel','Kettlebell','Unilateral'],
['Suitcase Carry','Suitcase Carry','Ganzkörper','Freihantel','Kurzhantel','Unilateral'],
['Sled Push','Sled Push','Beine','Sonstiges','Gewichtsschlitten','Bilateral'],
['Sled Pull','Sled Pull','Ganzkörper','Sonstiges','Gewichtsschlitten','Bilateral'],
['HS Iso-Lateral Chest Press einarmig','HS Single-Arm Iso-Lateral Chest Press','Brust','Maschine','Hammer Strength Iso-Lateral Chest Press','Unilateral'],
['HS Iso-Lateral Row einarmig','HS Single-Arm Iso-Lateral Row','Rücken','Maschine','Hammer Strength Iso-Lateral Row','Unilateral'],
['HS Iso-Lateral Shoulder Press einarmig','HS Single-Arm Iso-Lateral Shoulder Press','Schultern','Maschine','Hammer Strength Shoulder Press','Unilateral'],
['HS Kneeling Leg Curl einbeinig','HS Single-Leg Kneeling Curl','Beine','Maschine','Hammer Strength Kneeling Leg Curl','Unilateral'],
['HS Linear Hack Press','HS Linear Hack Press','Beine','Maschine','Hammer Strength Linear Hack Press','Bilateral'],
['HS Select Leg Extension einbeinig','HS Single-Leg Select Extension','Beine','Maschine','Hammer Strength Select Leg Extension','Unilateral'],
['Brustpresse einarmig Maschine','Single-Arm Machine Chest Press','Brust','Maschine','Einarmige Brustpresse','Unilateral'],
['Reverse Fly Maschine einarmig','Single-Arm Reverse Fly Machine','Schultern','Maschine','Reverse-Fly-Maschine','Unilateral'],
['Latzug supiniert','Supinated Lat Pulldown','Rücken','Maschine','Latzug mit Untergriff','Bilateral'],
['Kabel-Pullover kniend','Kneeling Cable Pullover','Rücken','Kabelzug','Kabelzug','Bilateral'],
['Kabel-Seitheben beidarmig','Dual Cable Lateral Raise','Schultern','Kabelzug','Zwei tiefe Kabelzüge','Bilateral'],
['Kabel-Face-Pull hoch','High Cable Face Pull','Schultern','Kabelzug','Seil am Kabelzug','Bilateral'],
['Kabel-Face-Pull mit Außenrotation','Face Pull with External Rotation','Schultern','Kabelzug','Seil am Kabelzug','Bilateral'],
['Trap-Bar-Kreuzheben','Trap Bar Deadlift','Beine','Freihantel','Trap Bar','Bilateral'],
['Defizit-Kreuzheben','Deficit Deadlift','Beine','Freihantel','Langhantel / Erhöhung','Bilateral'],
['Einarmiges Kurzhantel-Bankdrücken','Single-Arm Dumbbell Bench Press','Brust','Freihantel','Kurzhantel','Unilateral']
].map((x,i)=>({id:'ex-extra-'+(i+1),de:x[0],en:x[1],muscle:x[2],type:x[3],equipment:x[4],side:x[5],weightMode:x[3]==='Körpergewicht'?'bodyweight':'external',description:`${x[2]}-Fokus. Führe die Bewegung kontrolliert aus, halte die Position stabil und nutze einen schmerzfreien Bewegungsumfang.`}));

const seedPlans = [
{id:'ppl',name:'Push Pull Legs',version:1,active:true,days:[
{id:'ppl-push',name:'Push',exercises:['ex-1','ex-2','ex-3','ex-15','ex-19','ex-17'].map(id=>({exerciseId:id,sets:3,rest:90}))},
{id:'ppl-pull',name:'Pull',exercises:['ex-7','ex-8','ex-9','ex-11','ex-16','ex-18'].map(id=>({exerciseId:id,sets:3,rest:90}))},
{id:'ppl-legs',name:'Legs',exercises:['ex-21','ex-22','ex-24','ex-25','ex-27','ex-29'].map(id=>({exerciseId:id,sets:3,rest:120}))}
]},
{id:'uku',name:'Oberkörper / Unterkörper',version:1,active:true,days:[
{id:'uku-upper',name:'Oberkörper',exercises:['ex-1','ex-8','ex-3','ex-14','ex-17','ex-19'].map(id=>({exerciseId:id,sets:3,rest:90}))},
{id:'uku-lower',name:'Unterkörper',exercises:['ex-21','ex-22','ex-24','ex-25','ex-27','ex-29'].map(id=>({exerciseId:id,sets:3,rest:120}))}
]}
];
const freshState = () => ({schema:2,exercises:JSON.parse(JSON.stringify([...baseExercises,...extraExercises])),plans:JSON.parse(JSON.stringify(seedPlans)).map((p,i)=>({...p,active:i===0,lineageId:p.id})),sessions:[],bodyEntries:[],activeWorkout:null,settings:{appLanguage:'de',exerciseLanguage:'de',language:'de',unit:'kg',defaultRest:90,theme:'light',calendarMode:'month'},createdAt:new Date().toISOString()});
let state, db, currentView='home', calDate=new Date(), selectedDay=todayISO(), progressRange='week', exerciseFilter='Alle', restRemaining=90, restInterval=null, workoutInterval=null, dragId=null, dropTargetId=null;

function openDB(){return new Promise((resolve,reject)=>{
 if(!('indexedDB'in window)){resolve(null);return}
 const req=indexedDB.open('ironlog-db',1);
 req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('state'))d.createObjectStore('state')};
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
})}
async function loadState(){
 try{db=await openDB();if(db){const value=await new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const r=tx.objectStore('state').get('main');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});if(value)return normalizeState(value)}}
 catch(e){console.warn('IndexedDB nicht verfügbar',e)}
 try{const raw=localStorage.getItem('ironlog-state');if(raw)return normalizeState(JSON.parse(raw))}catch(e){console.warn(e)}
 return freshState();
}
function normalizeState(s){const f=freshState();const existing=Array.isArray(s.exercises)?s.exercises:[];const known=new Set(existing.map(e=>e.id));const out={...f,...s,settings:{...f.settings,...(s.settings||{}),appLanguage:s.settings?.appLanguage||'de',exerciseLanguage:s.settings?.exerciseLanguage||s.settings?.language||'de'},exercises:[...existing,...f.exercises.filter(e=>!known.has(e.id))],plans:Array.isArray(s.plans)?s.plans:f.plans,sessions:Array.isArray(s.sessions)?s.sessions:[],bodyEntries:Array.isArray(s.bodyEntries)?s.bodyEntries:[]};out.schema=2;out.plans.forEach(p=>{p.lineageId=p.lineageId||p.id;(p.days||[]).forEach(d=>(d.exercises||[]).forEach(x=>{delete x.reps;x.sets=Math.max(1,Number(x.sets)||3);x.rest=Math.max(0,Number(x.rest)||out.settings.defaultRest)}))});const active=out.plans.filter(p=>p.active).sort((a,b)=>Number(b.version||1)-Number(a.version||1))[0];out.plans.forEach(p=>p.active=!!active&&p.id===active.id);return out}
let cloud, saveOK=true, saveQueue=Promise.resolve();
function saveState(){
 $('#save-status').innerHTML='<i style="background:#d69b36"></i> Speichert…';
 const snapshot=JSON.stringify(state);
 saveQueue=saveQueue.then(async()=>{
   if(db){await new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(JSON.parse(snapshot),'main');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
   try{localStorage.setItem('ironlog-state',snapshot)}catch(e){if(!db)throw e;console.warn('localStorage-Fallback fehlgeschlagen',e)}
   $('#save-status').innerHTML='<i></i> Lokal gespeichert';
   saveOK=true;cloud?.saved(snapshot);return true;
 }).catch(e=>{saveOK=false;console.error(e);$('#save-status').textContent='Speicherfehler'});
 return saveQueue;
}
function toast(msg){const root=$('#toast-root');root.innerHTML=`<div class="toast">${esc(msg)}</div>`;setTimeout(()=>root.innerHTML='',2400)}
function exerciseById(id){return state.exercises.find(e=>e.id===id)}
function exName(e){const names=exerciseNameMap[e.id];const lang=state.settings.exerciseLanguage||'de';return (names?.[lang]||e[lang]||e.de||e.en||'Übung')}
function localTerm(value){if(state.settings.appLanguage!=='en')return value;const map={'Brust':'Chest','Rücken':'Back','Schultern':'Shoulders','Bizeps':'Biceps','Trizeps':'Triceps','Beine':'Legs','Gesäß':'Glutes','Waden':'Calves','Bauch':'Abs','Unterarme':'Forearms','Ganzkörper':'Full body','Maschine':'Machine','Freihantel':'Free weights','Körpergewicht':'Bodyweight','Kabelzug':'Cable','Bilateral':'Bilateral','Unilateral':'Unilateral','Langhantel':'Barbell','Kurzhanteln':'Dumbbells','Kurzhantel':'Dumbbell','Klimmzugstange':'Pull-up bar','Brustpresse':'Chest press','Butterfly-Maschine':'Pec deck','Kabelzug':'Cable machine','Schulterpresse':'Shoulder press','Beinpresse':'Leg press','Beinstrecker':'Leg extension','Beinbeuger':'Leg curl','Wadenmaschine':'Calf machine','Multipresse':'Smith machine','Nicht angegeben':'Not specified','Einseitig':'Unilateral','Sonstige':'Other'};return map[value]||value}
function allDays(){return state.plans.flatMap(p=>p.days.map(d=>({...d,planId:p.id,planName:p.name,version:p.version})))}
function getPlanDay(planId,dayId){const p=state.plans.find(x=>x.id===planId);return p?.days.find(d=>d.id===dayId)}
function showView(view){
 if(state.activeWorkout && view!=='workout')toast('Dein Workout läuft weiter – du kannst jederzeit zurückwechseln.');
 currentView=view;
 $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+view));
 $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.nav===view));
 if(view==='home')renderHome();if(view==='plans')renderPlans();if(view==='exercises')renderExercises();if(view==='calendar')renderCalendar();if(view==='progress')renderProgress();if(view==='history')renderHistory();if(view==='workout')renderWorkout();if(view==='settings')initSettings();window.IronLogI18n?.translatePage();
 window.scrollTo(0,0);
}
function navSetup(){document.addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(b){e.preventDefault();showView(b.dataset.nav)}});const settingsButton=$('#quick-settings');if(settingsButton)settingsButton.addEventListener('click',()=>showView('settings'))}
let profile=null;
function fillAvatar(el){
 const parts=(profile?.name||profile?.email?.split('@')[0]||'').trim().split(/\s+/);
 const initials=[parts[0],parts.length>1?parts.at(-1):''].map(s=>Array.from(s)[0]||'').join('').toLocaleUpperCase(locale());
 const label=initials||'IL', src=profile?.picture||'';
 if(el.dataset.picture===src&&el.dataset.initials===label)return;
 el.dataset.picture=src;el.dataset.initials=label;
 el.textContent=label;
 if(!src)return;
 const image=new Image();
 image.alt='';image.referrerPolicy='no-referrer';
 image.onload=()=>{if(el.dataset.picture===src)el.replaceChildren(image)};
 image.onerror=()=>{if(el.dataset.picture===src)delete el.dataset.picture};
 image.src=src;
}
function updateProfile(value){
 profile=value;
 fillAvatar($('#profile-button'));
 const card=$('#profile-card');
 if(!card)return;
 const en=state.settings.appLanguage==='en';
 fillAvatar(card.querySelector('.avatar'));
 card.querySelector('h2').textContent=profile?(profile.name||profile.email):(en?'Guest':'Gast');
 card.querySelector('p').textContent=profile?(profile.name?profile.email:'Google'):(en?'Saved on this device':'Lokal auf diesem Gerät');
 $('#profile-cloud').textContent=profile?(en?'Manage cloud backup':'Cloud-Sicherung verwalten'):(en?'Go to Google sign-in':'Zur Google-Anmeldung');
}
function openProfile(){
 const en=state.settings.appLanguage==='en';
 const plan=state.plans.find(p=>p.active);
 openModal(`<section id="profile-card" data-no-translate>
   <div class="profile-head"><strong>${en?'My profile':'Mein Profil'}</strong><button class="modal-close" aria-label="${en?'Close':'Schließen'}">×</button></div>
   <div class="avatar" aria-hidden="true"></div><h2></h2><p class="muted small"></p>
   <dl><div><dt>${en?'Active plan':'Aktiver Plan'}</dt><dd>${esc(plan?.name||(en?'None':'Keiner'))}</dd></div>
   <div><dt>${en?'Workouts on device':'Trainings auf diesem Gerät'}</dt><dd>${state.sessions.length}</dd></div></dl>
   <button id="profile-cloud" class="btn btn-primary btn-block"></button></section>`);
 updateProfile(profile);
 const close=$('#profile-card .modal-close');
 close.onclick=()=>{closeModal();$('#profile-button').focus()};
 close.focus();
 $('#profile-card').onkeydown=e=>{if(e.key==='Escape')close.click()};
 $('#profile-cloud').onclick=()=>{
   closeModal();showView('settings');
   $('#cloud').scrollIntoView({block:'center'});
 };
}
function renderHome(){
 const now=new Date();$('#today-label').textContent=now.toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
 const start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-((start.getDay()+6)%7));
 const sessions=state.sessions.filter(s=>new Date(s.startedAt)>=start);
 $('#week-workouts').textContent=sessions.length;$('#week-volume').textContent=kg(sessions.reduce((a,s)=>a+s.volume,0));$('#week-time').textContent=fmtNum(sessions.reduce((a,s)=>a+s.duration,0)/60)+' min';
 const recent=[...state.sessions].sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,3);
 $('#recent-workouts').innerHTML=recent.length?recent.map(sessionCard).join(''):'Noch keine Workouts. Dein erstes Training wartet. 💪';
 $('#home-plans').innerHTML=state.plans.filter(p=>p.active).slice(0,4).map(p=>`<div class="mini-plan"><strong>${esc(p.name)}</strong><small>${p.days.length} Trainingstage · Version ${p.version}</small></div>`).join('')||'<div class="empty-state">Noch keine aktiven Pläne.</div>';
}
function sessionCard(s){return `<article class="list-card"><div class="plan-card"><div><strong>${esc(s.dayName||s.name)}</strong><small>${esc(s.planName||'Freies Training')} · ${fmtDate(sessionDate(s))}</small></div><strong>${kg(s.volume)}</strong></div><div class="history-meta"><span>◷ ${Math.round(s.duration/60)} min</span><span>▤ ${s.exercises.length} Übungen</span><span>✓ ${s.completedSets} Sätze</span></div></article>`}
function latestPlanVersions(){
 const byLineage=new Map();
 state.plans.forEach(p=>{const key=p.lineageId||p.id;const old=byLineage.get(key);if(!old||Number(p.version||1)>Number(old.version||1))byLineage.set(key,p)});
 return [...byLineage.values()].sort((a,b)=>Number(!!b.active)-Number(!!a.active)||a.name.localeCompare(b.name,'de'));
}
function setActivePlan(planId){
 state.plans.forEach(p=>p.active=!!planId&&p.id===planId);
 saveState();renderPlans();if(currentView==='home')renderHome();
}
function deletePlanFamily(planId){
 const plan=state.plans.find(p=>p.id===planId);if(!plan)return;
 const lineage=plan.lineageId||plan.id;
 const count=state.plans.filter(p=>(p.lineageId||p.id)===lineage).length;
 if(!confirm(`„${plan.name}“ wirklich löschen? Dabei werden ${count} gespeicherte Version${count===1?'':'en'} dieses Plans entfernt. Bereits absolvierte Workouts in der Historie bleiben erhalten.`))return;
 state.plans=state.plans.filter(p=>(p.lineageId||p.id)!==lineage);
 saveState();renderPlans();if(currentView==='home')renderHome();toast('Trainingsplan gelöscht');
}
function renderPlans(){
 $('#plans-list').innerHTML=state.plans.length?latestPlanVersions().map(p=>{
  const lineage=p.lineageId||p.id,versions=state.plans.filter(x=>(x.lineageId||x.id)===lineage).length;
  return `<article class="list-card"><div class="plan-card"><div><strong>${esc(p.name)}</strong><small>Version ${p.version} · ${versions} gespeicherte Version${versions===1?'':'en'} · ${p.days.length} Trainingstage · ${p.active?'Aktiv':'Nicht aktiv'}</small><div class="tag-row">${p.days.map(d=>`<span class="tag">${esc(d.name)}</span>`).join('')}</div></div><div class="plan-actions"><button class="btn btn-outline btn-small" data-edit-plan="${p.id}">Bearbeiten</button><button class="btn ${p.active?'btn-primary':'btn-outline'} btn-small" data-toggle-plan="${p.id}">${p.active?'Deaktivieren':'Aktivieren'}</button><button class="btn btn-danger-outline btn-small" data-delete-plan="${p.id}">Löschen</button></div></div></article>`
 }).join(''):'<div class="empty-state">Noch keine Pläne vorhanden.</div>';
 $$('[data-edit-plan]').forEach(b=>b.onclick=()=>editPlan(b.dataset.editPlan));
 $$('[data-toggle-plan]').forEach(b=>b.onclick=()=>{const p=state.plans.find(x=>x.id===b.dataset.togglePlan);if(!p)return;const activate=!p.active;setActivePlan(activate?p.id:null);toast(activate?'Plan aktiviert':'Plan deaktiviert')});
 $$('[data-delete-plan]').forEach(b=>b.onclick=()=>deletePlanFamily(b.dataset.deletePlan));
}
function editPlan(id){
 const original=state.plans.find(x=>x.id===id);if(!original)return;
 const draft=JSON.parse(JSON.stringify(original));
 renderPlanEditor(draft,original);
}
function restorePlanVersion(versionId,currentId){
 const source=state.plans.find(p=>p.id===versionId),current=state.plans.find(p=>p.id===currentId);if(!source||!current)return;
 if(!confirm(`Version ${source.version} als neue Version wiederherstellen? Die aktuelle Version bleibt erhalten.`))return;
 const lineage=current.lineageId||current.id;
 const restored=JSON.parse(JSON.stringify(source));
 restored.id=uid();restored.lineageId=lineage;
 restored.version=Math.max(0,...state.plans.filter(p=>(p.lineageId||p.id)===lineage).map(p=>Number(p.version)||1))+1;
 restored.active=!!current.active;
 restored.days.forEach(d=>{d.id=uid()});
 if(restored.active)state.plans.forEach(p=>p.active=false);
 state.plans.push(restored);saveState();closeModal();renderPlans();toast(`Version ${source.version} als V${restored.version} wiederhergestellt`);
}
function renderPlanEditor(draft,original){
 const lineage=original?(original.lineageId||original.id):null;
 const history=original?state.plans.filter(p=>(p.lineageId||p.id)===lineage).sort((a,b)=>Number(b.version)-Number(a.version)):[];
 const restoreHtml=history.length>1?`<div class="plan-version-history"><h3>Frühere Versionen</h3><p>Eine alte Version wird als neue Version wiederhergestellt. Deine aktuelle Version bleibt erhalten.</p>${history.filter(v=>v.id!==original.id).map(v=>`<div class="modal-exercise"><div><strong>Version ${v.version}${v.active?' · Aktiv':''}</strong><small>${v.days.length} Trainingstage · ${esc(v.name)}</small></div><button class="btn btn-outline btn-small" data-restore-version="${v.id}">Wiederherstellen</button></div>`).join('')}</div>`:'';
 openModal(`<h2>${original?'Plan bearbeiten':'Neuen Trainingsplan erstellen'}</h2><p>${original?'Änderungen werden als neue Version gespeichert. Frühere Versionen kannst du unten gezielt wiederherstellen.':'Lege Trainingstage an und füge anschließend Übungen hinzu.'}</p><label class="field-label">Planname</label><input class="field" id="plan-version-name" value="${esc(draft.name)}"><div class="modal-list" id="plan-day-list">${draft.days.map(d=>`<div class="modal-exercise"><div><strong>${esc(d.name)}</strong><small>${d.exercises.length} Übungen</small></div><button class="btn btn-outline btn-small" data-edit-day-draft="${d.id}">Bearbeiten</button></div>`).join('')||'<p>Noch keine Trainingstage angelegt.</p>'}</div><label class="field-label">Trainingstag hinzufügen</label><div style="display:flex;gap:7px"><input class="field" id="new-day-name" placeholder="z. B. Push" style="margin:0"><button class="btn btn-outline" id="add-plan-day">＋</button></div>${restoreHtml}<div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-plan-version">${original?'Änderungen als neue Version speichern':'Plan speichern'}</button></div>`);
 const syncName=()=>{draft.name=$('#plan-version-name').value.trim()||draft.name};
 $$('[data-edit-day-draft]').forEach(b=>b.onclick=()=>{syncName();editPlanDayDraft(draft,b.dataset.editDayDraft,()=>renderPlanEditor(draft,original))});
 $$('[data-restore-version]').forEach(b=>b.onclick=()=>restorePlanVersion(b.dataset.restoreVersion,original.id));
 $('#add-plan-day').onclick=()=>{syncName();const name=$('#new-day-name').value.trim();if(!name){toast('Bitte einen Namen für den Trainingstag eingeben');return}draft.days.push({id:uid(),name,exercises:[]});renderPlanEditor(draft,original)};
 $('#modal-cancel').onclick=closeModal;
 $('#save-plan-version').onclick=()=>{syncName();if(!draft.days.length){toast('Lege mindestens einen Trainingstag an');return}const final=JSON.parse(JSON.stringify(draft));final.id=uid();final.lineageId=original?(original.lineageId||original.id):draft.id;final.version=original?Math.max(0,...state.plans.filter(p=>(p.lineageId||p.id)===final.lineageId).map(p=>Number(p.version)||1))+1:1;final.active=original?!!original.active:!state.plans.some(p=>p.active);final.days.forEach(d=>{d.id=uid()});if(final.active)state.plans.forEach(p=>p.active=false);state.plans.push(final);saveState();closeModal();renderPlans();toast(original?'Neue Planversion gespeichert':'Trainingsplan erstellt')};
}
function editPlanDayDraft(draft,dayId,returnToEditor){
 const d=draft.days.find(x=>x.id===dayId);if(!d)return;
 const render=()=>{
  openModal(`<h2>${esc(d.name)} bearbeiten</h2><label class="field-label">Name des Trainingstags</label><input id="day-name" class="field" value="${esc(d.name)}"><div class="modal-list">${d.exercises.map((x,i)=>{const e=exerciseById(x.exerciseId);return `<div class="modal-exercise" style="align-items:flex-start"><div style="flex:1;min-width:0"><strong>${esc(e?exName(e):'Unbekannte Übung')}</strong><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin-top:7px"><label class="small">Sätze<input class="field" style="padding:7px;margin:3px 0" type="number" min="1" max="20" data-day-sets="${i}" value="${x.sets}"></label><label class="small">Pause s<input class="field" style="padding:7px;margin:3px 0" type="number" min="0" max="900" data-day-rest="${i}" value="${x.rest||state.settings.defaultRest}"></label></div></div><button class="btn btn-outline btn-small" data-remove-day-ex="${i}">×</button></div>`}).join('')||'<p>Füge Übungen zu diesem Trainingstag hinzu.</p>'}</div><button class="btn btn-outline btn-block" id="day-add-ex">＋ Übung hinzufügen</button><div class="modal-actions"><button class="btn btn-outline" id="day-back">Zurück</button><button class="btn btn-primary" id="save-day-draft">Speichern</button></div>`);
  $$('[data-remove-day-ex]').forEach(b=>b.onclick=()=>{readInputs();d.exercises.splice(Number(b.dataset.removeDayEx),1);render()});
  $('#day-add-ex').onclick=()=>{readInputs();openExercisePicker(e=>{d.exercises.push({exerciseId:e.id,sets:3,rest:state.settings.defaultRest});render()})};
  $('#day-back').onclick=()=>{readInputs();d.name=$('#day-name').value.trim()||d.name;returnToEditor()};
  $('#save-day-draft').onclick=()=>{readInputs();d.name=$('#day-name').value.trim()||d.name;returnToEditor()};
 };
 const readInputs=()=>{ $$('[data-day-sets]').forEach(el=>d.exercises[Number(el.dataset.daySets)].sets=Math.max(1,Math.min(20,Number(el.value)||3)));$$('[data-day-rest]').forEach(el=>d.exercises[Number(el.dataset.dayRest)].rest=Math.max(0,Math.min(900,Number(el.value)||0)));};
 render();
}
function addPlan(){
 openModal(`<h2>Neuen Trainingsplan erstellen</h2><p>Gib deinem Split einen Namen.</p><label class="field-label">Planname</label><input id="new-plan-name" class="field" placeholder="z. B. Mein 4er Split"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="create-plan">Weiter</button></div>`);
 $('#modal-cancel').onclick=closeModal;$('#create-plan').onclick=()=>{const name=$('#new-plan-name').value.trim();if(!name){toast('Bitte einen Namen eingeben');return}const draft={id:uid(),name,version:1,active:!state.plans.some(p=>p.active),days:[]};renderPlanEditor(draft,null)};
}
function renderExercises(){
 const q=($('#exercise-search').value||'').toLowerCase();
 const list=state.exercises.filter(e=>(exerciseFilter==='Alle'||e.type===exerciseFilter||e.side===exerciseFilter)&&[e.de,e.en,e.muscle,e.equipment,e.type].join(' ').toLowerCase().includes(q));
 $('#exercise-count').textContent=`${list.length} Übungen`;
 $('#exercise-list').innerHTML=list.map(e=>`<article class="exercise-card"><div class="exercise-symbol">${e.type==='Maschine'?'▤':e.type==='Freihantel'?'◈':e.type==='Kabelzug'?'⌁':'↗'}</div><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}${e.side==='Unilateral'?' · '+(state.settings.appLanguage==='en'?'Unilateral':'Einseitig'):''}</small><small>ⓘ ${esc(localTerm(e.equipment))}</small><button class="text-btn" data-ex-info="${e.id}">Details ansehen →</button></article>`).join('')||'<div class="empty-state">Keine Übungen gefunden.</div>';
 $$('[data-ex-info]').forEach(b=>b.onclick=()=>showExerciseInfo(b.dataset.exInfo));
}
function showExerciseInfo(id){const e=exerciseById(id);if(!e)return;openModal(`<h2 data-no-translate>${esc(exName(e))}</h2><p>${esc(e.description||'Keine Beschreibung hinterlegt.')}</p><div class="tag-row"><span class="tag">${esc(localTerm(e.muscle))}</span><span class="tag">${esc(localTerm(e.type))}</span><span class="tag">${esc(localTerm(e.side))}</span></div><div class="panel exercise-info"><b style="font-size:11px">Equipment</b><p>${esc(localTerm(e.equipment))}</p><b style="font-size:11px">Ausführung</b><p>Saubere Technik, kontrollierte negative Phase und den Bewegungsumfang ohne Schwung ausführen.</p></div><button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`);$('#modal-cancel').onclick=closeModal}
function addExercise(onCreated=null){
 openModal(`<h2>Eigene Übung</h2><label class="field-label">Name (Deutsch)</label><input id="custom-de" class="field" placeholder="z. B. Kabelrudern eng"><label class="field-label">Name (Englisch, optional)</label><input id="custom-en" class="field" placeholder="Close-Grip Cable Row"><label class="field-label">Muskelgruppe</label><select id="custom-muscle" class="field">${['Brust','Rücken','Schultern','Bizeps','Trizeps','Beine','Gesäß','Waden','Bauch','Unterarme','Ganzkörper'].map(x=>`<option>${x}</option>`).join('')}</select><label class="field-label">Equipment / Typ</label><select id="custom-type" class="field"><option>Maschine</option><option>Freihantel</option><option>Körpergewicht</option><option>Kabelzug</option><option>Sonstiges</option></select><label class="field-label">Equipment-Info</label><input id="custom-equipment" class="field" placeholder="z. B. Kabelzug, enger Griff"><label class="field-label">Ausführung</label><select id="custom-side" class="field"><option>Bilateral</option><option>Unilateral</option></select><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-custom-ex">Speichern</button></div>`);
 $('#modal-cancel').onclick=closeModal;$('#save-custom-ex').onclick=()=>{const de=$('#custom-de').value.trim();if(!de){toast('Bitte einen Namen eingeben');return}state.exercises.push({id:uid(),de,en:$('#custom-en').value.trim()||de,muscle:$('#custom-muscle').value,type:$('#custom-type').value,equipment:$('#custom-equipment').value.trim()||'Nicht angegeben',side:$('#custom-side').value,weightMode:'external',description:'Eigene Übung.'});saveState();closeModal();renderExercises();toast('Übung hinzugefügt');if(onCreated)onCreated(state.exercises.at(-1))};
}
function openExercisePicker(onPick){
 const q='<div class="search-wrap"><span>⌕</span><input id="picker-search" placeholder="Übung suchen…"></div><div class="modal-list" id="picker-list"></div>';
 openModal(`<h2>Übung hinzufügen</h2><p>Du kannst auch Übungen außerhalb deines Splits hinzufügen.</p>${q}<button class="btn btn-outline btn-block" id="picker-custom">＋ Eigene Übung erstellen</button>`);
 const render=()=>{const term=$('#picker-search').value.toLowerCase();const arr=state.exercises.filter(e=>[e.de,e.en,e.muscle,e.type].join(' ').toLowerCase().includes(term));$('#picker-list').innerHTML=arr.slice(0,70).map(e=>`<button class="modal-exercise" data-pick="${e.id}"><span><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}</small></span><b>＋</b></button>`).join('')||'<p>Keine Treffer.</p>';$$('[data-pick]').forEach(b=>b.onclick=()=>{const e=exerciseById(b.dataset.pick);closeModal();onPick(e)})};
 $('#picker-search').oninput=render;$('#picker-custom').onclick=()=>{closeModal();addExercise(onPick)};render();
}
function setupWorkoutSelect(){
 const select=$('#workout-plan-select');
 const plans=latestPlanVersions();
 const previous=select.value;
 select.innerHTML=plans.map(p=>`<option value="${p.id}">${esc(p.name)} · V${p.version}${p.active?' · Aktiv':''}</option>`).join('')+'<option value="">Freies Training</option>';
 const active=plans.find(p=>p.active);
 select.value=plans.some(p=>p.id===previous)?previous:(active?.id||plans[0]?.id||'');
 updateWorkoutDays();
}
function updateWorkoutDays(){
 const p=latestPlanVersions().find(x=>x.id===$('#workout-plan-select').value);
 const daySelect=$('#workout-day-select');
 const previous=daySelect.value;
 daySelect.innerHTML=p?.days.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')||'<option value="">Freies Training</option>';
 if(p&&p.days.some(d=>d.id===previous))daySelect.value=previous;
 const d=p?.days.find(x=>x.id===daySelect.value);
 $('#workout-preview').innerHTML=d?d.exercises.map(x=>{const e=exerciseById(x.exerciseId);return `<span data-no-translate>${esc(e?exName(e):'Übung')}</span> · ${x.sets} Sätze · ${x.rest||state.settings.defaultRest}s Pause`}).join('<br>')||'Dieser Trainingstag hat noch keine Übungen. Du kannst sie während des Workouts hinzufügen.':'Freies Training – Übungen während des Workouts hinzufügen.';
}
function startWorkout(){
 const p=latestPlanVersions().find(x=>x.id===$('#workout-plan-select').value),d=p?.days.find(x=>x.id===$('#workout-day-select').value);
 if(state.activeWorkout){showView('workout');return}
 const exercises=(d?.exercises||[]).map(x=>{const previous=[...state.sessions].sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).flatMap(session=>session.exercises).find(ex=>ex.exerciseId===x.exerciseId);return {id:uid(),exerciseId:x.exerciseId,rest:x.rest||state.settings.defaultRest,sets:Array.from({length:x.sets||3},(_,i)=>{const oldSet=previous?.sets[i]||previous?.sets.at(-1);return {weight:Number(oldSet?.weight)||0,reps:Number(oldSet?.reps)||0,done:false}})}});
 state.activeWorkout={id:uid(),planId:p?.id||null,planName:p?.name||'Freies Training',planVersion:p?.version||null,dayId:d?.id||null,dayName:d?.name||'Freies Training',startedAt:new Date().toISOString(),exercises};
 restRemaining=Number(state.settings.defaultRest)||90;saveState();showView('workout');
}
function renderWorkout(){
 const active=!!state.activeWorkout;$('#workout-setup').hidden=active;$('#active-workout').hidden=!active;
 if(!active){setupWorkoutSelect();return}
 $('#active-plan-label').textContent=`${state.activeWorkout.planName} · ${state.activeWorkout.planVersion?'V'+state.activeWorkout.planVersion:''}`;$('#active-workout-title').textContent=state.activeWorkout.dayName;
 $('#active-exercises').innerHTML=state.activeWorkout.exercises.map((x,index)=>renderActiveExercise(x,index)).join('')||'<div class="empty-state">Noch keine Übungen. Füge deine erste hinzu.</div>';
 bindWorkoutControls();updateWorkoutMetrics();updateDuration();$('#rest-display').textContent=timerFormat(restRemaining);
 if(workoutInterval)clearInterval(workoutInterval);workoutInterval=setInterval(updateDuration,1000);
}
function renderActiveExercise(x,index){
 const e=exerciseById(x.exerciseId);return `<article class="active-exercise" draggable="true" data-active-ex="${x.id}"><div class="exercise-head"><span class="drag-handle" title="Ziehen zum Sortieren">⠿</span><div class="exercise-head-main"><strong data-no-translate>${esc(e?exName(e):'Unbekannte Übung')}</strong><small>${esc(localTerm(e?.muscle||''))} · ${esc(localTerm(e?.equipment||''))}</small></div><button class="icon-btn" data-info-active="${e?.id||''}" aria-label="Übungsinfo">ⓘ</button><button class="icon-btn" data-remove-active="${x.id}" aria-label="Übung entfernen">×</button></div><div class="exercise-tools"><button data-rest-ex="${x.id}">Pause: ${x.rest}s</button><button data-add-set="${x.id}">＋ Satz</button><button data-move-up="${x.id}">↑</button><button data-move-down="${x.id}">↓</button></div><div class="sets-head"><span>SATZ</span><span>GEWICHT (${state.settings.unit})</span><span>WIEDERHOLUNGEN</span><span>✓</span></div>${x.sets.map((s,i)=>`<div class="set-row"><span class="set-number">${i+1}</span><input class="set-input" type="number" inputmode="decimal" min="0" step="0.5" value="${displayWeight(s.weight)}" data-set-weight="${x.id}" data-index="${i}" aria-label="Gewicht Satz ${i+1}"><input class="set-input" type="number" inputmode="numeric" min="0" step="1" value="${s.reps}" data-set-reps="${x.id}" data-index="${i}" aria-label="Wiederholungen Satz ${i+1}"><button class="set-done ${s.done?'checked':''}" data-set-done="${x.id}" data-index="${i}" aria-label="Satz ${i+1} erledigt">✓</button></div>`).join('')}</article>`;
}
function bindWorkoutControls(){
 $$('[data-set-weight]').forEach(el=>el.onchange=()=>{const x=findActive(el.dataset.setWeight);if(!x)return;x.sets[+el.dataset.index].weight=Math.max(0,storedWeight(Number(el.value)||0));saveState();updateWorkoutMetrics()});
 $$('[data-set-reps]').forEach(el=>el.onchange=()=>{const x=findActive(el.dataset.setReps);if(!x)return;x.sets[+el.dataset.index].reps=Math.max(0,Math.floor(Number(el.value)||0));saveState();updateWorkoutMetrics()});
 $$('[data-set-done]').forEach(el=>el.onclick=()=>{const x=findActive(el.dataset.setDone);if(!x)return;const s=x.sets[+el.dataset.index];s.done=!s.done;saveState();renderWorkout()});
 $$('[data-add-set]').forEach(el=>el.onclick=()=>{const x=findActive(el.dataset.addSet),last=x.sets.at(-1)||{weight:0,reps:0,done:false};x.sets.push({weight:last.weight,reps:last.reps,done:false});saveState();renderWorkout()});
 $$('[data-remove-active]').forEach(el=>el.onclick=()=>{state.activeWorkout.exercises=state.activeWorkout.exercises.filter(x=>x.id!==el.dataset.removeActive);saveState();renderWorkout()});
 $$('[data-info-active]').forEach(el=>el.onclick=()=>showExerciseInfo(el.dataset.infoActive));
 $$('[data-rest-ex]').forEach(el=>el.onclick=()=>{const x=findActive(el.dataset.restEx);if(!x)return;openModal(`<h2>Pausenzeit</h2><p>${esc(exName(exerciseById(x.exerciseId)))}</p><label class="field-label">Sekunden</label><input class="field" type="number" id="exercise-rest-value" min="0" max="900" value="${x.rest}"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-ex-rest">Übernehmen</button></div>`);$('#modal-cancel').onclick=closeModal;$('#save-ex-rest').onclick=()=>{x.rest=Math.max(0,Math.min(900,Number($('#exercise-rest-value').value)||0));restRemaining=x.rest;saveState();closeModal();renderWorkout()}});
 $$('[data-move-up]').forEach(el=>el.onclick=()=>moveExercise(el.dataset.moveUp,-1));
 $$('[data-move-down]').forEach(el=>el.onclick=()=>moveExercise(el.dataset.moveDown,1));
 const cards=$$('.active-exercise');cards.forEach(card=>{const handle=card.querySelector('.drag-handle');handle.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;e.preventDefault();dragId=card.dataset.activeEx;card.classList.add('dragging')});card.addEventListener('dragstart',()=>{dragId=card.dataset.activeEx;card.classList.add('dragging')});card.addEventListener('dragend',()=>{dragId=null;card.classList.remove('dragging')});card.addEventListener('dragover',e=>e.preventDefault());card.addEventListener('drop',e=>{e.preventDefault();if(!dragId||dragId===card.dataset.activeEx)return;const arr=state.activeWorkout.exercises,from=arr.findIndex(x=>x.id===dragId),to=arr.findIndex(x=>x.id===card.dataset.activeEx);const [item]=arr.splice(from,1);arr.splice(to,0,item);saveState();renderWorkout()})});
}
function findActive(id){return state.activeWorkout?.exercises.find(x=>x.id===id)}
function moveExercise(id,delta){const arr=state.activeWorkout.exercises,i=arr.findIndex(x=>x.id===id),j=i+delta;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];saveState();renderWorkout()}
function updateWorkoutMetrics(){
 if(!state.activeWorkout)return;let volume=0,done=0,total=0;
 state.activeWorkout.exercises.forEach(x=>x.sets.forEach(s=>{volume+=Number(s.weight||0)*Number(s.reps||0);if(s.done)done++;total++}));
 $('#live-volume').textContent=kg(volume);$('#live-sets').textContent=`${done} / ${total}`;
}
function updateDuration(){if(!state.activeWorkout)return;const seconds=Math.max(0,Math.floor((Date.now()-new Date(state.activeWorkout.startedAt).getTime())/1000));$('#workout-duration').textContent=timerFormat(seconds)}
function timerFormat(seconds){const m=Math.floor(seconds/60),s=seconds%60;return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
function toggleRest(){if(restInterval){clearInterval(restInterval);restInterval=null;$('#rest-toggle').textContent='Weiter';$('#rest-status').textContent='Pausiert';return}if(restRemaining<=0)restRemaining=Number(state.settings.defaultRest)||90;$('#rest-toggle').textContent='Pause';$('#rest-status').textContent='Pause läuft';restInterval=setInterval(()=>{restRemaining--;$('#rest-display').textContent=timerFormat(restRemaining);if(restRemaining<=0){clearInterval(restInterval);restInterval=null;$('#rest-toggle').textContent='Start';$('#rest-status').textContent='Pause vorbei – weiter geht’s!';if(navigator.vibrate)navigator.vibrate([180,100,180])}},1000)}
function finishWorkout(){
 if(!state.activeWorkout)return;const a=state.activeWorkout;
 const volume=a.exercises.reduce((sum,x)=>sum+x.sets.reduce((v,s)=>v+Number(s.weight||0)*Number(s.reps||0),0),0);
 const completedSets=a.exercises.reduce((sum,x)=>sum+x.sets.filter(s=>s.done).length,0);
 const duration=Math.max(0,Math.floor((Date.now()-new Date(a.startedAt).getTime())/1000));
 if(!a.exercises.length){toast('Füge mindestens eine Übung hinzu');return}
 const session={...JSON.parse(JSON.stringify(a)),endedAt:new Date().toISOString(),duration,volume,completedSets,exercises:a.exercises.map(x=>({...x,name:exName(exerciseById(x.exerciseId)),muscle:exerciseById(x.exerciseId)?.muscle||''}))};
 state.sessions.push(session);state.activeWorkout=null;clearInterval(workoutInterval);clearInterval(restInterval);workoutInterval=restInterval=null;saveState();openModal(`<h2>Starkes Training! 💪</h2><p>${esc(session.dayName)} wurde gespeichert.</p><div class="stats-grid"><div class="stat-card"><strong>${kg(volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(duration/60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${completedSets}</strong><small>Erledigte Sätze</small></div></div><button class="btn btn-primary btn-block" id="modal-done">Fertig</button>`);$('#modal-done').onclick=()=>{closeModal();showView('home')};
}
function cancelWorkout(){openModal(`<h2>Workout verlassen?</h2><p>Wenn du bestätigst, wird das laufende Workout verworfen und nicht in der Historie gespeichert. Möchtest du wirklich abbrechen?</p><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Weiter trainieren</button><button class="btn btn-primary" id="leave-workout">Verlassen</button></div>`);$('#modal-cancel').onclick=closeModal;$('#leave-workout').onclick=()=>{closeModal();state.activeWorkout=null;clearInterval(workoutInterval);clearInterval(restInterval);saveState();showView('home');toast('Entwurf verworfen')}}
function renderCalendar(){
 const mode=state.settings.calendarMode||'month';const y=calDate.getFullYear(),m=calDate.getMonth();$('#calendar-title').textContent=mode==='week'?`KW ${Math.ceil((((new Date(selectedDay+'T12:00:00')-new Date(new Date(selectedDay+'T12:00:00').getFullYear(),0,1))/86400000)+new Date(selectedDay+'T12:00:00').getDay()+1)/7)} · ${fmtDate(selectedDay,{month:'long',year:'numeric'})}`:calDate.toLocaleDateString(locale(),{month:'long',year:'numeric'});
 const first=new Date(y,m,1),offset=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),prevDays=new Date(y,m,0).getDate();
 const workoutDates=new Set(state.sessions.map(s=>sessionDate(s)));
 let html='';const weekStart=new Date(selectedDay+'T12:00:00');weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));const cellCount=mode==='week'?7:42;for(let i=0;i<cellCount;i++){let day,month=m,year=y,muted=false;if(mode==='week'){const date=new Date(weekStart);date.setDate(weekStart.getDate()+i);day=date.getDate();month=date.getMonth();year=date.getFullYear();muted=date.getMonth()!==m}else if(i<offset){day=prevDays-offset+i+1;month=m-1;muted=true}else if(i>=offset+days){day=i-offset-days+1;month=m+1;muted=true}else day=i-offset+1;
 const date=new Date(year,month,day),iso=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
 html+=`<button class="day-cell ${muted?'muted-day':''} ${iso===todayISO()?'today':''} ${iso===selectedDay?'selected':''} ${workoutDates.has(iso)?'has-workout':''}" data-date="${iso}">${day}</button>`}
 $('#calendar-days').innerHTML=html;$$('[data-date]').forEach(b=>b.onclick=()=>{selectedDay=b.dataset.date;renderCalendar()});
 $('#selected-date-title').textContent=fmtDate(selectedDay,{weekday:'long',day:'numeric',month:'long'});
 const sessions=state.sessions.filter(s=>sessionDate(s)===selectedDay);
 if(mode==='week'){const start=new Date(weekStart),items=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const iso=localISODate(d),rows=state.sessions.filter(s=>sessionDate(s)===iso);return `<div class="list-card"><strong>${fmtDate(iso,{weekday:'long',day:'2-digit',month:'short'})}</strong>${rows.length?rows.map(x=>`<small>${esc(x.dayName||x.planName)} · ${Math.round(x.duration/60)} min</small>`).join(''):'<small>Kein Training</small>'}</div>`}).join('');$('#calendar-day-detail').innerHTML=items}else $('#calendar-day-detail').innerHTML=sessions.length?sessions.map(sessionCard).join(''):'<div class="empty-state">An diesem Tag ist kein Training gespeichert.</div>';
}
function renderHistory(){const filter=$('#history-plan-filter')?.value||'all';const select=$('#history-plan-filter');if(select){const old=filter;select.innerHTML='<option value="all">Alle Profile</option>'+[...new Set(state.sessions.map(s=>s.planName||'Freies Training'))].map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');select.value=[...select.options].some(o=>o.value===old)?old:'all';select.onchange=renderHistory;}const arr=[...state.sessions].filter(s=>filter==='all'||(s.planName||'Freies Training')===filter).sort((a,b)=>b.startedAt.localeCompare(a.startedAt));$('#history-list').innerHTML=arr.length?arr.map(s=>`<article class="list-card"><div class="plan-card"><div><strong>${esc(s.dayName)}</strong><small>${esc(s.planName)} · ${fmtDate(sessionDate(s))}</small></div><strong>${kg(s.volume)}</strong></div><div class="history-meta"><span>◷ ${Math.round(s.duration/60)} min</span><span>${s.exercises.length} Übungen</span><span>${s.completedSets} erledigte Sätze</span></div><button class="text-btn" data-session-detail="${s.id}">Details ansehen →</button></article>`).join(''):'<div class="empty-state">Noch keine abgeschlossenen Workouts.</div>';$$('[data-session-detail]').forEach(b=>b.onclick=()=>showSession(b.dataset.sessionDetail))}
function showSession(id){const s=state.sessions.find(x=>x.id===id);if(!s)return;openModal(`<h2>${esc(s.dayName)}</h2><p>${fmtDate(sessionDate(s))} · ${esc(s.planName)}</p><div class="stats-grid"><div class="stat-card"><strong>${kg(s.volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(s.duration/60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${s.completedSets}</strong><small>Erledigte Sätze</small></div></div><div class="modal-list">${s.exercises.map(x=>`<div class="modal-exercise"><span><strong data-no-translate>${esc(x.name||exName(exerciseById(x.exerciseId))||'Übung')}</strong><small>${x.sets.map((set,i)=>`S${i+1}: ${fmtNum(displayWeight(set.weight))} ${state.settings.unit} × ${set.reps}`).join(' · ')}</small></span></div>`).join('')}</div><button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`);$('#modal-cancel').onclick=closeModal}
function rangeStart(range){const d=new Date();d.setHours(0,0,0,0);if(range==='week'){d.setDate(d.getDate()-((d.getDay()+6)%7));return d}if(range==='month'){d.setDate(1);return d}if(range==='year'){d.setMonth(0,1);return d}return new Date(0)}
function renderProgress(){
 const start=rangeStart(progressRange),sessions=state.sessions.filter(s=>new Date(s.startedAt)>=start),volume=sessions.reduce((a,s)=>a+s.volume,0),duration=sessions.reduce((a,s)=>a+s.duration,0);
 $('#stat-workouts').textContent=sessions.length;$('#stat-volume').textContent=kg(volume);$('#stat-duration').textContent=fmtNum(duration/3600)+' h';$('#stat-records').textContent=countRecords(start);
 drawVolumeChart(sessions);renderStrengthSelect();renderMuscles(sessions);renderBodyStats();
}
function drawCanvasChart(canvas,labels,values,unit){
 const ctx=canvas.getContext('2d'),w=canvas.clientWidth||320,h=190,dpr=window.devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
 const pad={l:36,r:8,t:12,b:28},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b,max=Math.max(1,...values)*1.15;
 ctx.strokeStyle='#eee9f3';ctx.lineWidth=1;ctx.fillStyle='#938b9e';ctx.font='9px DM Sans';ctx.textAlign='right';
 for(let i=0;i<4;i++){const y=pad.t+ch*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillText(fmtNum(max*(1-i/3)),pad.l-7,y+3)}
 if(!values.length){ctx.textAlign='center';ctx.fillText('Noch keine Daten vorhanden',w/2,h/2);return}
 const pts=values.map((v,i)=>({x:pad.l+(values.length===1?cw/2:cw*i/(values.length-1)),y:pad.t+ch-(v/max)*ch}));
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#8054d8';ctx.lineWidth=2.5;ctx.stroke();
 pts.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fillStyle='#8054d8';ctx.fill()});
 ctx.fillStyle='#938b9e';ctx.textAlign='center';labels.forEach((l,i)=>{if(labels.length<=7||i===0||i===labels.length-1||i%Math.ceil(labels.length/5)===0)ctx.fillText(l,pts[i].x,h-7)});
}
function drawVolumeChart(sessions){
 const grouped={};sessions.forEach(s=>{const d=sessionDate(s);grouped[d]=(grouped[d]||0)+s.volume});const entries=Object.entries(grouped).sort((a,b)=>a[0].localeCompare(b[0])).slice(-14);
 drawCanvasChart($('#volume-chart'),entries.map(x=>x[0].slice(5)),entries.map(x=>displayWeight(x[1])),state.settings.unit);
}
function renderStrengthSelect(){
 const ids=[...new Set(state.sessions.flatMap(s=>s.exercises.map(e=>e.exerciseId)))];const select=$('#exercise-stat-select');const old=select.value;
 select.innerHTML=ids.map(id=>{const e=exerciseById(id);return `<option data-no-translate value="${id}">${esc(e?exName(e):id)}</option>`}).join('')||'<option value="">Noch keine Daten</option>';
 if(ids.includes(old))select.value=old;drawStrengthChart(select.value);
}
function drawStrengthChart(id){
 const rows=[];state.sessions.slice().sort((a,b)=>a.startedAt.localeCompare(b.startedAt)).forEach(s=>s.exercises.filter(e=>e.exerciseId===id).forEach(e=>{const best=e.sets.reduce((a,b)=>(Number(b.weight)||0)>(Number(a.weight)||0)?b:a,{weight:0,reps:0});if(Number(best.weight)>0)rows.push({date:sessionDate(s),weight:Number(best.weight),reps:Number(best.reps)||0})}));
 drawCanvasChart($('#strength-chart'),rows.map(x=>x.date.slice(5)),rows.map(x=>displayWeight(x.weight)),state.settings.unit);
 drawCanvasChart($('#reps-chart'),rows.map(x=>x.date.slice(5)),rows.map(x=>x.reps),'Wdh.');
}
function renderMuscles(sessions){
 const counts={};sessions.forEach(s=>s.exercises.forEach(e=>{const muscle=e.muscle||exerciseById(e.exerciseId)?.muscle||'Sonstige';counts[muscle]=(counts[muscle]||0)+e.sets.length}));
 const max=Math.max(1,...Object.values(counts));$('#muscle-stats').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([name,n])=>`<div class="muscle-row"><span>${esc(name)}</span><div class="bar-track"><div class="bar-fill" style="width:${n/max*100}%"></div></div><b>${n} Sätze</b></div>`).join('')||'<div class="no-data">Noch keine Trainingsdaten.</div>';
}
function countRecords(start){
 // Older workouts establish the baseline. Only records in the selected range count.
 const best=new Map();
 let records=0;
 const now=Date.now();
 for(const session of [...state.sessions].sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt))){
   const time=Date.parse(session.startedAt);
   if(!Number.isFinite(time)||time>now)continue;
   for(const exercise of session.exercises){
     const id=exercise.exerciseId;
     for(const set of exercise.sets){
       const weight=Number(set.weight);
       if(set.done===false || !(set.reps>0) || !Number.isFinite(weight) || weight<=(best.get(id)||0))continue;
       best.set(id,weight);
       if(time>=start)records++;
     }
   }
 }
 return records;
}
function renderBodyStats(){
 const latest=state.bodyEntries.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];$('#body-stats').innerHTML=latest?Object.entries(latest.values).map(([k,v])=>`<div class="body-chip">${esc(k)}<strong>${esc(k==='Körpergewicht'?fmtNum(displayWeight(v)):fmtNum(v))} ${k==='Körpergewicht'?state.settings.unit:'cm'}</strong></div>`).join(''):`<div class="no-data">Noch keine Körperdaten eingetragen.</div>`;
}
function addBodyEntry(){
 const names=['Körpergewicht','Brust','Taille','Hüfte','Oberarm','Unterarm','Oberschenkel','Wade','Nacken'];
 openModal(`<h2>Körperdaten eintragen</h2><p>Alle Felder sind optional. Du kannst eigene Messwerte ergänzen.</p><label class="field-label">Datum</label><input type="date" id="body-date" class="field" value="${todayISO()}"><div id="body-inputs">${names.map(n=>`<label class="field-label">${n} (${n==='Körpergewicht'?state.settings.unit:'cm'})</label><input class="field" type="number" step="0.1" min="0" data-body-name="${n}" placeholder="Optional">`).join('')}</div><label class="field-label">Eigener Messwert (optional)</label><input id="body-custom-name" class="field" placeholder="z. B. Schulter"><input id="body-custom-value" class="field" type="number" step="0.1" placeholder="Wert"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-body">Speichern</button></div>`);
 $('#modal-cancel').onclick=closeModal;$('#save-body').onclick=()=>{const values={};$$('[data-body-name]').forEach(el=>{if(el.value!=='')values[el.dataset.bodyName]=el.dataset.bodyName==='Körpergewicht'?storedWeight(Number(el.value)):Number(el.value)});const cn=$('#body-custom-name').value.trim(),cv=$('#body-custom-value').value;if(cn&&cv)values[cn]=Number(cv);if(!Object.keys(values).length){toast('Bitte mindestens einen Wert eintragen');return}state.bodyEntries.push({id:uid(),date:$('#body-date').value||todayISO(),values});saveState();closeModal();renderBodyStats();toast('Körperdaten gespeichert')};
}
function openModal(html){$('#modal-root').innerHTML=`<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;$('#modal-root').querySelector('.modal-backdrop').addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))closeModal()})}
function closeModal(){$('#modal-root').innerHTML=''}
function exportData(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`ironlog-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);toast('Backup exportiert')}
function importData(file){if(!file)return;const reader=new FileReader();reader.onload=async()=>{try{const parsed=JSON.parse(reader.result);if(!parsed||!Array.isArray(parsed.sessions)||!Array.isArray(parsed.plans)||!Array.isArray(parsed.exercises))throw new Error('Ungültiges Backup');if(!confirm('Das Backup ersetzt alle aktuell lokalen Daten. Vorher am besten ein Backup exportieren. Fortfahren?'))return;cloud?.disconnect();state=normalizeState(parsed);await saveState();toast('Backup importiert');showView('home')}catch(e){alert('Import fehlgeschlagen: '+e.message)}};reader.readAsText(file)}
function resetData(){if(!confirm('Wirklich alle lokalen IronLog-Daten löschen? Dieser Schritt kann nicht rückgängig gemacht werden.'))return;if(!confirm('Letzte Sicherheitsabfrage: Daten wirklich vollständig zurücksetzen?'))return;cloud?.disconnect();state=freshState();saveState().then(()=>{toast('Lokale Daten zurückgesetzt');showView('home')})}
function refreshLocalizedView(){document.documentElement.lang=state.settings.appLanguage==='en'?'en':'de';if(currentView==='home')renderHome();if(currentView==='plans')renderPlans();if(currentView==='exercises')renderExercises();if(currentView==='calendar')renderCalendar();if(currentView==='progress')renderProgress();if(currentView==='history')renderHistory();if(currentView==='workout')renderWorkout();if(currentView==='settings')initSettings();window.IronLogI18n?.translatePage()}
function bindStatic(){
 $('#profile-button').onclick=openProfile;
 $('#home-start').onclick=()=>showView('workout');$('#add-plan').onclick=addPlan;$('#add-exercise').onclick=addExercise;
 $('#exercise-search').oninput=renderExercises;$('#exercise-filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;exerciseFilter=b.dataset.filter;$$('.filter-chip').forEach(x=>x.classList.toggle('selected',x===b));renderExercises()};
 $('#workout-plan-select').onchange=updateWorkoutDays;$('#workout-day-select').onchange=updateWorkoutDays;$('#begin-workout').onclick=startWorkout;
 $('#workout-add-exercise').onclick=()=>openExercisePicker(e=>{state.activeWorkout.exercises.push({id:uid(),exerciseId:e.id,rest:Number(state.settings.defaultRest),sets:[{weight:0,reps:0,done:false},{weight:0,reps:0,done:false},{weight:0,reps:0,done:false}]});saveState();renderWorkout()});
 $('#finish-workout').onclick=finishWorkout;$('#cancel-workout').onclick=cancelWorkout;
 $('#rest-toggle').onclick=toggleRest;$('#rest-plus').onclick=()=>{restRemaining=Math.min(3600,restRemaining+10);$('#rest-display').textContent=timerFormat(restRemaining)};$('#rest-minus').onclick=()=>{restRemaining=Math.max(0,restRemaining-10);$('#rest-display').textContent=timerFormat(restRemaining)};$('#rest-reset').onclick=()=>{if(restInterval){clearInterval(restInterval);restInterval=null}restRemaining=Number(state.settings.defaultRest)||90;$('#rest-display').textContent=timerFormat(restRemaining);$('#rest-toggle').textContent='Start';$('#rest-status').textContent='Bereit, wenn du es bist.'};
 $('#calendar-mode').onchange=e=>{state.settings.calendarMode=e.target.value;saveState();renderCalendar()};$('#cal-prev').onclick=()=>{if((state.settings.calendarMode||'month')==='week'){const d=new Date(selectedDay+'T12:00:00');d.setDate(d.getDate()-7);selectedDay=localISODate(d);calDate=new Date(d.getFullYear(),d.getMonth(),1)}else calDate.setMonth(calDate.getMonth()-1);renderCalendar()};$('#cal-next').onclick=()=>{if((state.settings.calendarMode||'month')==='week'){const d=new Date(selectedDay+'T12:00:00');d.setDate(d.getDate()+7);selectedDay=localISODate(d);calDate=new Date(d.getFullYear(),d.getMonth(),1)}else calDate.setMonth(calDate.getMonth()+1);renderCalendar()};
 $('#progress-range').onclick=e=>{const b=e.target.closest('[data-range]');if(!b)return;progressRange=b.dataset.range;$$('#progress-range button').forEach(x=>x.classList.toggle('selected',x===b));renderProgress()};
 $('#exercise-stat-select').onchange=e=>drawStrengthChart(e.target.value);$('#add-body-entry').onclick=addBodyEntry;
 $('#export-data').onclick=exportData;$('#import-data').onchange=e=>importData(e.target.files[0]);$('#reset-data').onclick=resetData;
 const themeSelect=$('#theme-select');if(themeSelect)themeSelect.onchange=e=>{state.settings.theme=e.target.value;applyTheme(e.target.value);saveState()};
 $('#language-select').onchange=e=>{state.settings.appLanguage=e.target.value;saveState();refreshLocalizedView()};
 $('#exercise-language-select').onchange=e=>{state.settings.exerciseLanguage=e.target.value;saveState();refreshLocalizedView()};
 $('#unit-select').onchange=e=>{state.settings.unit=e.target.value;saveState();refreshLocalizedView()};
 $('#default-rest').onchange=e=>{state.settings.defaultRest=Number(e.target.value);saveState()};
}
function applyTheme(theme){
 const root=document.documentElement;
 root.dataset.theme=theme;
 document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--chrome').trim();
}
function initSettings(){cloud?.render();const theme=state.settings.theme||'light';document.documentElement.lang=state.settings.appLanguage==='en'?'en':'de';const description=document.querySelector('meta[name="description"]');if(description)description.content=state.settings.appLanguage==='en'?'Your personal workout tracker. Offline, fast and clear.':'Dein persönlicher Workout-Tracker. Offline, schnell und übersichtlich.';applyTheme(theme);if($('#theme-select'))$('#theme-select').value=theme;if($('#calendar-mode'))$('#calendar-mode').value=state.settings.calendarMode||'month';if($('#language-select'))$('#language-select').value=state.settings.appLanguage||'de';if($('#exercise-language-select'))$('#exercise-language-select').value=state.settings.exerciseLanguage||state.settings.language||'de';if($('#unit-select'))$('#unit-select').value=state.settings.unit;if($('#default-rest'))$('#default-rest').value=String(state.settings.defaultRest)}
function setupTouchReorder(){
 document.addEventListener('pointermove',e=>{if(!dragId||e.pointerType!=='touch')return;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.active-exercise');$$('.active-exercise').forEach(c=>c.classList.remove('drop-target'));dropTargetId=target?.dataset.activeEx||null;if(target&&dropTargetId!==dragId)target.classList.add('drop-target')});
 document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'||!dragId)return;const from=dragId,to=dropTargetId;dragId=null;dropTargetId=null;$$('.active-exercise').forEach(c=>c.classList.remove('dragging','drop-target'));if(from&&to&&from!==to){const arr=state.activeWorkout?.exercises;if(!arr)return;const a=arr.findIndex(x=>x.id===from),b=arr.findIndex(x=>x.id===to);if(a>=0&&b>=0){const [item]=arr.splice(a,1);arr.splice(b,0,item);saveState();renderWorkout()}}});
}
async function init(){
 await loadExerciseNames();state=await loadState();
 cloud=window.createIronCloud?.({
   onProfile:updateProfile,
   read:()=>JSON.stringify(state),
   ready:async()=>{await saveQueue;return saveOK},
   english:()=>state.settings.appLanguage==='en',
   restore:async data=>{
     const prior=state;
     state=normalizeState(data);
     if(!await saveState()){state=prior;throw Error('storage')}
     location.reload();
   }
 });
 bindStatic();navSetup();initSettings();setupTouchReorder();
 if('serviceWorker'in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('SW registration',e));
 if(cloud?.callback)showView('settings');
 else if(state.activeWorkout){restRemaining=Number(state.settings.defaultRest)||90;showView('workout')}else showView('home');
 const translationObserver=new MutationObserver(()=>window.IronLogI18n?.translatePage());translationObserver.observe(document.body,{childList:true,subtree:true});
 window.addEventListener('resize',()=>{if(currentView==='progress')renderProgress()});
}
init();
})();