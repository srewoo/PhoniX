const TIPS: readonly { readonly title: string; readonly body: string }[] = [
  { title: 'Say the pure sound', body: 'Say "mmm", not "muh"; "sss", not "suh". Keep each sound short and clean so sounds can be glued into words. The app\'s sound buttons say them the right way, so tap one if you are unsure.' },
  { title: 'Let them blend first', body: 'Point under the letters and say the sounds, then wait. Give your child time to push the sounds together before you say the word. A long pause is learning, not failing.' },
  { title: 'My turn, your turn', body: 'You say the sound, then they say it. Keep it playful, like an echo game. Turn on "I sit with my child" in the Explorers tab and the app will leave a gap for their turn.' },
  { title: 'Point at the sound buttons', body: 'Under each word are dots and dashes, one for every sound. Tap each one together, left to right, then run a finger under the whole word and say it.' },
  { title: 'Praise the effort', body: 'Say "you kept trying" or "I like how you sounded that out", not only "correct". Children who feel safe to be wrong keep having a go.' },
  { title: 'Little and often', body: 'Ten minutes a day beats an hour at the weekend. Stop while it is still fun. The short lessons setting (Explorers tab) helps with the youngest.' },
  { title: 'Fix one thing at a time', body: 'If there are several slips, say the right sound for just one and move on. Come back to the others another day. The "Sounds to practise" list on the Progress tab shows where to look.' },
  { title: 'Read the stories together', body: 'Each world has a short story that uses only sounds your child has met. Let them read what they can and take turns with the tricky words. Talk about the pictures too.' },
];

/** "How to help": one scannable page of tips for a grown-up sitting with a 4 to 6 year old. Text only. */
export function HelpTab() {
  return (
    <div className="parent__prose">
      <h2>How to help</h2>
      <p>You do not need to be a teacher. A few small habits make a big difference.</p>
      <ol className="parent__tips">
        {TIPS.map((t) => <li key={t.title}><strong>{t.title}.</strong> {t.body}</li>)}
      </ol>
    </div>
  );
}
