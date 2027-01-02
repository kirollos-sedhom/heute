import { GRAMMAR } from './content/grammar'
import { SPEAKING } from './content/speaking'
import { EXAM_MINUTES, MIN_WORDS, WRITING } from './content/writing'
import { anki, b1Practice, b2Practice, discord, DW, platform, VHS } from './links'
import { MODULE_NAME } from './types'
import type { Module, State, Task } from './types'

export interface Description {
  title: string
  /** One or two concrete sentences. */
  text: string
  minutes: number
  open?: { label: string; url: string }
  /** Exact steps in another tool, in order. */
  steps?: string[]
}

/** Working times of the real exams. Speaking includes 15 minutes to prepare. */
const B1_MIN: Record<Module, number> = { lesen: 65, hoeren: 40, schreiben: 60, sprechen: 30 }
const B2_MIN: Record<Module, number> = { lesen: 65, hoeren: 40, schreiben: 75, sprechen: 30 }

const HOW: Record<Module, string> = {
  lesen: 'Do all five parts without a dictionary, then check your answers.',
  hoeren: 'Do all four parts without pausing the audio, then check your answers.',
  schreiben: 'Write every text on the page without help, then check it for mistakes.',
  sprechen: 'Prepare for 15 minutes, then speak out loud and record yourself.',
}

const where = (level: 'B1' | 'B2', set: number, m: Module) => {
  if (set === 1) return ''
  if (m === 'hoeren') {
    if (level === 'B1' && set === 2) return ' Use Prüfungstraining 2: PDF and audio.'
    return level === 'B1' ? ` Use Prüfungstraining ${set - 2} under Jugendliche: PDF and audio.` : ' Use the set under Jugendliche: PDF and audio.'
  }
  return ` It is in the ${MODULE_NAME[m]} part of the PDF.`
}

const b1 = (set: number, m: Module): Description => ({
  title: `B1 exam practice: ${MODULE_NAME[m]}`,
  text: `${HOW[m]}${where('B1', set, m)}`,
  minutes: B1_MIN[m],
  open: { label: `Open B1 ${MODULE_NAME[m]}`, url: b1Practice(set, m) },
})

const b2 = (title: string, set: number, m: Module, again: boolean): Description => ({
  title,
  text: `${HOW[m]}${where('B2', set, m)}${again ? ' You have seen this set before, so be strict with yourself.' : ''}`,
  minutes: B2_MIN[m],
  open: { label: `Open B2 ${MODULE_NAME[m]}`, url: b2Practice(set, m) },
})

/** Tests 1 and 3 use the set for adults, tests 2 and 4 the one for young people. */
export const mockSet = (n: number) => (n % 2 === 1 ? 1 : 2)

/** Without a number when someone else makes the clips, because their names are not known. */
const clipName = (set: number | null, clip: 1 | 2) => (set === null ? `clip ${clip} of the newest set` : `“Set ${set}, clip ${clip}”`)

/** The five listening steps of a set. Nothing is recorded here, because this happens on the bus. */
function listening({ step, set, before }: Extract<Task, { kind: 'listen' }>): { title: string; text: string } {
  const clip = step > 2 ? 2 : 1
  const name = clipName(set, clip)
  const again = step === 1 ? (set === null ? ' If there is no new set, take last week’s again.' : set === before ? ' There are no new clips, so this is last week’s set again.' : '') : ''
  if (step === 5)
    return {
      title: 'Both clips, faster',
      text: `In Shadowing Player, open ${name.replace('clip 2', 'clip 1')} and then clip 2. Tap Shadowing Mode, set Options > Speed to 1.25× and leave the text hidden.`,
    }
  if (step % 2 === 1)
    return {
      title: `Clip ${clip}: listen`,
      text: `In Shadowing Player, open ${name} and tap Shadowing Mode, so the text stays hidden. Go through all sentences with Play and Next, twice, then write down the main idea.${again}`,
    }
  return {
    title: `Clip ${clip}: read along`,
    text: `In Shadowing Player, open ${name} and play it while you read the text. Then save 5 useful phrases.`,
  }
}

export function describe(task: Task, s: Pick<State, 'discord' | 'ankiforge'>): Description {
  switch (task.kind) {
    case 'anki': {
      const url = anki(platform())
      return {
        title: 'Anki',
        text: `Do your due cards. Stop when the time is up, even if some are left.${platform() === 'android' ? ' If Google Play appears, tap Open there.' : ''}`,
        minutes: 20,
        ...(url ? { open: { label: 'Open Anki', url } } : {}),
      }
    }
    case 'listen':
      return { ...listening(task), minutes: 25 }
    case 'rest':
      return { title: 'Rest.', text: '', minutes: 0 }
    case 'shadow':
      return {
        title: 'Shadowing',
        text: `In Shadowing Player, open ${clipName(task.set, task.clip)} and tap Shadowing Mode. Record the 5 hardest sentences, tap Compare, and repeat each one until your rhythm matches.`,
        minutes: 10,
      }
    case 'prep':
      return {
        title: `Make clip set ${task.set}`,
        text: 'Make the two clips for your next morning rides on the Windows PC, 2 to 3 minutes each.',
        minutes: 15,
        steps: [
          'Save the newest “Langsam gesprochene Nachrichten” audio from DW on the PC.',
          `In Clip Maker, drop the file in, type the title “Set ${task.set}, clip 1” and press Create lesson. Choose 2 to 3 minutes and press Continue.`,
          'Press Review transcript and correct it against the text on the DW page.',
          'Press Export lesson, then Export ZIP, then Send to phone. Scan the code with the phone on the same Wi-Fi.',
          'In Shadowing Player, tap Import Lesson ZIP and choose the file.',
          `Press Create another lesson and do the same for “Set ${task.set}, clip 2”.`,
        ],
        open: { label: 'Open DW news', url: DW },
      }
    case 'b1':
      return b1(task.set, task.module)
    case 'mock':
      return b2(`Test ${task.n}: ${MODULE_NAME[task.module]}`, mockSet(task.n), task.module, task.n > 2)
    case 'main': {
      if (task.module && task.n <= 8) return b1(task.set!, task.module)
      if (task.module) return b2(`Timed B2 ${MODULE_NAME[task.module]}`, task.set!, task.module, true)
      const lesson = Math.ceil((task.n - 8) / 2)
      const first = task.n % 2 === 1
      return {
        title: `Lesson ${lesson}, ${first ? 'first' : 'second'} half`,
        text: first
          ? `Open lesson ${lesson} in the B2 Beruf course and work from the start to about the middle.`
          : `Open lesson ${lesson} in the B2 Beruf course, continue where you stopped and finish it.`,
        minutes: 60,
        open: { label: 'Open the course', url: VHS },
      }
    }
    case 'speaking': {
      const item = SPEAKING[task.n - 1]!
      return {
        title: item.topic,
        text:
          item.format === 'discussion'
            ? 'Join a German voice channel on Discord and discuss the topic with someone. Answer all four questions and use at least three of the phrases.'
            : 'Prepare for 15 minutes. Then join a German voice channel on Discord, give someone a talk of about 4 minutes, answer their questions and do it again.',
        minutes: 50,
        open: { label: 'Open Discord', url: discord(s.discord, platform()) },
      }
    }
    case 'writing': {
      const item = WRITING[task.n - 1]!
      return {
        title: item.title,
        text: `Write at least ${MIN_WORDS[item.format]} words. In the exam you get ${EXAM_MINUTES[item.format]} minutes for this. Use the rest to correct it.`,
        minutes: 60,
      }
    }
    case 'grammar': {
      const unit = GRAMMAR[task.n - 1]!
      return { title: unit.title, text: 'Read the rule and the six examples. Then say each example out loud and change one word in it.', minutes: 15 }
    }
    case 'forge': {
      const topic = GRAMMAR[task.n - 1]!.title
      return {
        title: 'AnkiForge',
        text: `Write German sentences in Practice, on your phone or your PC. Use today’s topic in as many as you can: ${topic}.`,
        minutes: 25,
        steps: [
          'On the phone, open the AnkiForge app. On the PC, open Anki, choose File > Create Backup, then double-click start.bat in the AnkiForge folder and open Practice.',
          'Press Start today’s words. Write a German sentence for each situation and press Check. For another round, press 3 more words.',
          'Every mistake becomes a card by itself. If it doesn’t, press Make a card. Stop at 10 mistakes.',
          'The cards are made on the PC, with Anki and AnkiForge open. After that, press Sync in Anki on your phone.',
        ],
        ...(s.ankiforge ? { open: { label: 'Open AnkiForge', url: s.ankiforge } } : {}),
      }
    }
  }
}
