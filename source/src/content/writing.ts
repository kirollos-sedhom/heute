export interface WritingItem {
  format: 'forum' | 'formal'
  title: string
  situation: string
  points: [string, string, string, string]
}

export const MIN_WORDS = { forum: 150, formal: 100 } as const
/** Working time in the real B2 exam for this kind of text. */
export const EXAM_MINUTES = { forum: 50, formal: 25 } as const

const forum = (title: string, situation: string, points: WritingItem['points']): WritingItem => ({ format: 'forum', title, situation, points })
const formal = (title: string, situation: string, points: WritingItem['points']): WritingItem => ({ format: 'formal', title, situation, points })

export const WRITING: WritingItem[] = [
  forum('Soziale Medien erst ab 16?', 'In einem Internetforum diskutieren die Teilnehmenden darüber, ob soziale Medien erst ab 16 Jahren erlaubt sein sollten. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu einer festen Altersgrenze.',
    'Erklären Sie, warum soziale Medien für Jugendliche so wichtig sind.',
    'Nennen Sie andere Möglichkeiten, Jugendliche im Internet zu schützen.',
    'Nennen Sie Vorteile dieser Möglichkeiten.',
  ]),
  formal('Einen Praktikumstag verschieben', 'Sie machen ein Praktikum in einem Kindergarten. Am Donnerstag können Sie nicht kommen, weil Sie einen wichtigen Termin bei einer Behörde haben. Schreiben Sie eine Nachricht an die Leiterin, Frau Berger.', [
    'Bitten Sie um Verständnis für Ihre Situation.',
    'Erklären Sie, warum Sie den Termin nicht verschieben können.',
    'Machen Sie einen Vorschlag, wann Sie die Zeit nachholen.',
    'Fragen Sie, ob Sie noch etwas vorbereiten sollen.',
  ]),
  forum('Homeoffice für alle?', 'In einem Forum zum Thema Beruf wird gefragt, ob alle Beschäftigten das Recht haben sollten, von zu Hause aus zu arbeiten. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu diesem Recht.',
    'Begründen Sie, warum viele Menschen gern zu Hause arbeiten.',
    'Nennen Sie Probleme, die dabei entstehen können.',
    'Beschreiben Sie eine Lösung, die für beide Seiten gut wäre.',
  ]),
  formal('Eine Schicht tauschen', 'Sie arbeiten in einem kleinen Hotel. Am kommenden Samstag haben Sie Dienst, möchten aber zur Hochzeit Ihrer Schwester gehen. Schreiben Sie eine Nachricht an Ihren Vorgesetzten, Herrn Lorenz.', [
    'Erklären Sie Ihre Situation.',
    'Schlagen Sie vor, wer Ihren Dienst übernehmen könnte.',
    'Zeigen Sie Verständnis dafür, dass am Wochenende viel zu tun ist.',
    'Bitten Sie um eine schnelle Antwort.',
  ]),
  forum('Handys im Unterricht', 'In einem Bildungsforum geht es um die Frage, ob Schülerinnen und Schüler ihr Handy im Unterricht benutzen dürfen. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu Handys im Unterricht.',
    'Nennen Sie Gründe, warum viele Schulen Handys verbieten.',
    'Beschreiben Sie, wie man Handys im Unterricht sinnvoll einsetzen könnte.',
    'Nennen Sie Vorteile einer klaren Regel für alle.',
  ]),
  formal('In einen anderen Kurs wechseln', 'Sie besuchen einen Deutschkurs am Abend. Wegen neuer Arbeitszeiten können Sie nicht mehr pünktlich kommen. Schreiben Sie eine Nachricht an die Kursleiterin, Frau Winter.', [
    'Beschreiben Sie, was sich bei Ihrer Arbeit geändert hat.',
    'Drücken Sie Ihr Bedauern aus.',
    'Fragen Sie nach einem Kurs am Wochenende.',
    'Erkundigen Sie sich nach den Kosten für den Wechsel.',
  ]),
  forum('Billige Mode', 'In einem Forum zum Thema Umwelt diskutieren die Teilnehmenden über sehr billige Kleidung. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu billiger Mode.',
    'Erklären Sie, warum so viele Menschen billige Kleidung kaufen.',
    'Nennen Sie andere Möglichkeiten, sich gut zu kleiden.',
    'Nennen Sie Vorteile dieser Möglichkeiten.',
  ]),
  formal('Die Heizung im Büro', 'Seit einer Woche funktioniert die Heizung in Ihrem Büro nicht richtig. Schreiben Sie eine Nachricht an Herrn Seidel, der in Ihrer Firma für das Gebäude zuständig ist.', [
    'Beschreiben Sie das Problem genau.',
    'Erklären Sie, welche Folgen es für Ihre Arbeit hat.',
    'Schlagen Sie eine Lösung für die nächsten Tage vor.',
    'Bitten Sie höflich um einen Termin für die Reparatur.',
  ]),
  forum('Kindergarten als Pflicht?', 'In einem Elternforum wird darüber gesprochen, ob alle Kinder ab drei Jahren einen Kindergarten besuchen müssen. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu einer Kindergartenpflicht.',
    'Begründen Sie, warum der Kindergarten für Kinder wichtig sein kann.',
    'Nennen Sie Gründe, warum manche Eltern ihr Kind lieber zu Hause betreuen.',
    'Machen Sie einen Vorschlag, wie man diese Familien unterstützen könnte.',
  ]),
  formal('Eine Idee für den Kindergarten', 'Sie arbeiten als Aushilfe in einem Kindergarten und möchten mit den Kindern ein kleines Gartenprojekt machen. Schreiben Sie eine Nachricht an die Leiterin, Frau Aydin.', [
    'Stellen Sie Ihre Idee kurz vor.',
    'Erklären Sie, was die Kinder dabei lernen.',
    'Beschreiben Sie, was Sie dafür brauchen.',
    'Bitten Sie um ein Gespräch.',
  ]),
  forum('Nur noch vier Tage arbeiten', 'In einem Wirtschaftsforum wird über die Vier-Tage-Woche diskutiert. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zur Vier-Tage-Woche.',
    'Erklären Sie, warum sich viele Beschäftigte mehr Freizeit wünschen.',
    'Nennen Sie Berufe, in denen das Modell schwierig ist.',
    'Beschreiben Sie eine andere Möglichkeit, Beschäftigte zu entlasten.',
  ]),
  formal('Einen Tag pro Woche zu Hause arbeiten', 'Sie haben einen langen Weg zur Arbeit und möchten einmal pro Woche von zu Hause aus arbeiten. Schreiben Sie eine Nachricht an Ihre Vorgesetzte, Frau Krüger.', [
    'Nennen Sie Ihren Wunsch und den Grund dafür.',
    'Erklären Sie, welche Aufgaben Sie zu Hause erledigen können.',
    'Schlagen Sie eine Probezeit vor.',
    'Zeigen Sie Verständnis für mögliche Bedenken.',
  ]),
  forum('Künstliche Intelligenz in der Schule', 'In einem Bildungsforum geht es darum, ob Jugendliche ihre Hausaufgaben mit künstlicher Intelligenz machen dürfen. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung dazu.',
    'Erklären Sie, warum Jugendliche diese Programme gern nutzen.',
    'Nennen Sie Risiken für das Lernen.',
    'Beschreiben Sie, wie Schulen sinnvoll damit umgehen könnten.',
  ]),
  formal('Nach einem Vorstellungsgespräch', 'Vor zwei Wochen hatten Sie ein Vorstellungsgespräch in einem Kindergarten. Bis jetzt haben Sie keine Antwort bekommen. Schreiben Sie eine Nachricht an Herrn Brandt.', [
    'Bedanken Sie sich für das Gespräch.',
    'Fragen Sie nach dem Stand der Entscheidung.',
    'Erklären Sie, warum Sie die Stelle weiterhin interessiert.',
    'Bieten Sie an, fehlende Unterlagen nachzureichen.',
  ]),
  forum('Eine Innenstadt ohne Autos', 'In einem Stadtforum wird darüber diskutiert, ob private Autos in der Innenstadt verboten werden sollen. Schreiben Sie einen Beitrag.', [
    'Äußern Sie Ihre Meinung zu einem solchen Verbot.',
    'Nennen Sie Gründe, warum viele Menschen mit dem Auto in die Stadt fahren.',
    'Nennen Sie andere Möglichkeiten, in die Innenstadt zu kommen.',
    'Nennen Sie Vorteile dieser Möglichkeiten.',
  ]),
  formal('Eine Aufgabe wird nicht rechtzeitig fertig', 'Sie sollen bis Freitag eine Präsentation für Ihre Firma vorbereiten. Sie merken, dass Sie es nicht schaffen. Schreiben Sie eine Nachricht an Ihren Vorgesetzten, Herrn Paulsen.', [
    'Informieren Sie ihn über den aktuellen Stand.',
    'Nennen Sie die Gründe für die Verzögerung.',
    'Schlagen Sie einen neuen Termin vor.',
    'Entschuldigen Sie sich und zeigen Sie, dass Ihnen die Aufgabe wichtig ist.',
  ]),
]
