# Earlier humor and learning research

The study-tool direction below was rejected by the owner and removed. The current product brief is [the classroom soundboard design](design-direction.md). This file is retained as research history.

Research checked December 21, 2026. Audience: US high school students learning German, roughly A1–B1. These are product hypotheses, not a claim that a whole generation finds the same things funny.

## What the current evidence supports

| Source | What it actually tells us | Decision for fraubot |
| --- | --- | --- |
| [Pew: Teens, Social Media and AI Chatbots, December 2025](https://www.pewresearch.org/internet/2025/12/09/teens-social-media-and-ai-chatbots-2025/) | A survey of 1,458 US teens puts YouTube, TikTok and Instagram in their everyday media diet. Platform usage does not establish a preference for a joke. | Use quick, conversational delivery; do not pretend a Reddit roundup represents high schoolers. |
| [TikTok Next 2026, North America](https://ads.tiktok.com/business/library/TikTok_Next_2026_Trend_Report_NA.pdf) | The platform's commercial forecast emphasizes shared context, less polished presentation and community participation. This is marketing research, not an independent teen humor experiment. | Start with the actual classroom situation. Write a reply someone could say aloud. Cut the explanation after the punchline. |
| [Langenscheidt: Jugendwort 2026](https://www.langenscheidt.com/jugendwort-des-jahres) | The youth vote selected Ragebait, with Crashout and Peak as finalists. It documents German youth vocabulary, not what belongs in every learner's sentence. | Keep slang optional. Never manufacture a personal attack or outrage just to sound current. |
| [Collins: Word of the Year 2026](https://www.collinsdictionary.com/woty) | Mogging is documented as playful, ironic upstaging among Gen Z and Gen Alpha. It is also now mainstream. | The useful mechanism is an unexpected status reversal. Pasting the word into unrelated German is not the joke. |
| [Oxford: 2026 Word of the Year press kit](https://corp.oup.com/oxford-word-of-the-year-2026-press-kit/) | The shortlist reflects concern about synthetic content and authenticity; it is not a school comedy survey. | Avoid generic AI monologues, fake engagement statistics and claims of guaranteed humor. |
| [LSSU: 2026 banished words](https://www.lssu.edu/traditions/banishedwords/) | A self-selected annual complaint list is a counter-signal about overexposure, not a representative youth vote. | Do not hardcode 6-7, cooked, aura or any other catchphrase as a recurring punchline. |

The older [humor reference dataset](../data/humor-reference.json) contains public snippets and cached captures. Those excerpts keep their original provenance and dates; they are not fresh December observations. Direct Instagram access was unavailable during this review. We did not fabricate new comment samples, engagement counts or access to private student chats. New German examples are original writing.

## The writing brief

- Answer this question, then turn one concrete detail. Deadpan understatement, literal interpretation, reversal and a small absurd escalation are useful mechanisms.
- Default to one or two short sentences. A joke is allowed to stop. Longer settings remain available.
- German comes first; the English must preserve its actual meaning. No English meme translated word for word into broken German.
- Swearing is available when it earns its place. A required swear in every answer makes the voice repetitive.
- Dry and chaotic delivery should feel different: dry understates; chaos commits to one ridiculous consequence. Neither needs a personal insult.
- Prefer relatable situations: being called on, group projects, a mysteriously shifting verb, homework, presentations and the bell. Do not make struggling students the target.
- Fictional sample answers are examples to adapt, not assertions about what a student actually did.

## What helps a struggling German student

| Source | Evidence / scope | Product decision |
| --- | --- | --- |
| [Goethe A1 exam training](https://www.goethe.de/en/m/spr/prf/ueb/pa1.html) | Free listening, reading, writing and speaking practice, including material for young people. | Include short, reusable speaking phrases and link directly to official practice. |
| [Goethe A2 exam training](https://www.goethe.de/ins/us/en/spr/prf/ueb/pa2.html) | Exam-like practice, vocabulary lists and examples of the speaking component. | Practice reasons, plans, opinions and past events, rather than only isolated vocabulary. |
| [Goethe A2 overview of phrases and grammar](https://lernplattform.goethe.de/pluginfile.php/1534641/mod_folder/content/0/DTonlineA2_gesamt_K01-18_GR-RM_Rueckschau_EN.pdf) | Reference material covering sentence structure, cases, tense and everyday communication. | Provide original drills on verb position, weil, modals, accusative/dative, negation and Perfekt, each with an explanation. |
| [DW: accusative and dative objects](https://static.dw.com/downloads/57485498/Grammar_english_episode030.pdf) | Explains subject and object roles with concrete examples. | Explain why den or dem fits; do not grade without feedback. Avoid the false rule that all movement means accusative. |
| [Learning Scientists: spacing and retrieval](https://www.learningscientists.org/learning-scientists-podcast/2018/3/7/episode-14-how-students-can-use-spacing-and-retrieval-practice) | Cognitive scientists describe recalling before checking and distributing practice over time. | Let students attempt an answer, see feedback, retry mistakes and revisit saved material later. |
| [Learning Scientists: varied retrieval, September 2026](https://www.learningscientists.org/blog/2026/9/17) | Summarizes experiments on applying concepts to varied examples; the experiments use undergraduates and science material. | Mix German examples across contexts. This is a reasoned design application, not evidence that this specific app improves German grades. |

## Concrete changes and honest evaluation

1. Replace the compulsory-profane, paragraph-length humor contract with concise contextual examples and selectable delivery.
2. Put the German reply's useful pattern in the existing note field and display it. Offer a straightforward answer when a playful reply is selected.
3. Add free local practice with explanations, missed-question retries, review scheduling and saved real-German replies.
4. Keep fictional speech visibly labeled. Keep fake German out of saved study cards.
5. Verify actual behavior: topic matching, request validation, demo translation pairs, review scheduling, storage recovery, mobile layout and keyboard use.

Automated checks cannot establish that a joke lands. A useful next user test is to show classmates a small set of unlabeled old/new pairs, ask which they would actually send, and record the line they found forced. Do the same for explanations: ask a student to answer a new variation without looking. Do not claim either test has happened until it has.

## What we actually checked

- Browser: completed a five-question case round with a deliberate mistake, inspected its explanation, retried the missed question, saved a reply, revealed and rated it, and verified saved lines and progress after reloading.
- Layout: inspected the desk and practice screens at the normal preview size, 375px and 1280px. The 375px phrase bank had no horizontal overflow.
- Live text: tested the eight-question matrix repeatedly while revising prompts, including exact classroom questions, novel group-work/food questions, and A1/A2 Normal answers. All samples in the final matrix met the four-field response contract and selected word range. This measures structure, not humor.
- A more expensive model comparison was slower and still produced weak or illogical jokes. The default model remains Muse Ember 1.0. Funny mode gets a moderate reasoning budget; other modes keep minimal reasoning. See [Meta's reasoning documentation](https://dev.meta.ai/docs/reasoning).
- Live testing exposed invented timetable details, a notebook magically doing homework after a student becomes invisible, and unrelated food personification. The prompt now rules out those failure patterns. Reviewed lines handle exact matching questions; new wording and Again still generate fresh output and remain variable.
- The deterministic practice material has explanations and manually reviewed German examples. AI tips are generated and can still be wrong; the app does not claim a measured improvement in grades or a tested approval rate among teens.

The eight questions are a development smoke matrix, not an independent benchmark: prompt revisions were informed by these examples. Classroom testing with actual students has not happened. Voice recognition quality and audio at a real classroom distance have not been re-evaluated in this change.
