import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarClock, Check, Mic, Phone, Plus, Share2, Sparkles, Square, Volume2, X } from 'lucide-react';
import { useLog } from '../context/LogContext';
import { MILESTONE_CATALOG, getMilestoneById } from '../data/milestones';
import { MAX_VOICES_PER_PAGE, SUGGESTED_RELATIONS, THEN_NOW_QUESTIONS } from '../data/familyQuestions';
import { calculateAgeMonths, formatChildAge } from '../lib/guardrails';
import {
  buildFamilyPageId,
  cleanVoiceText,
  fillQuestion,
  formatWeekRange,
  getWeekKey,
  localThread,
  localWeave,
  pickElderQuestion,
  pickWeeklyQuestion,
  toVoicePayload,
  voicesForWeek,
  type FamilyMember,
  type FamilyPage,
  type FamilyVoice,
  type ThenNowPage,
} from '../lib/familyCircle';
import {
  addFamilyMember,
  addFamilyPage,
  addFamilyVoice,
  addThenNowPage,
  addWeeklyLetter,
  JAYA_PENS,
  loadFamilyMembers,
  loadFamilyPages,
  loadFamilyVoices,
  loadJayaPen,
  loadThenNowPages,
  loadWeeklyLetters,
  removeFamilyVoice,
  saveJayaPen,
  type JayaPen,
} from '../lib/familyCircleStore';
import { recordLocalFunnelEvent } from '../lib/localFunnel';
import {
  buildNudgeRequest,
  isQuietHour,
  localDateKey,
  nudgeAllowedToday,
  pickNudgeCandidate,
  saveLastNudge,
} from '../lib/nudges';
import {
  notificationState,
  requestNotificationPermission,
  showNudgeNotification,
  type NotificationState,
} from '../lib/notifications';
import {
  buildWeeklyLetterEntries,
  entriesForWeek,
  localWeeklyLetter,
  type WeeklyLetter,
} from '../lib/weeklyLetter';
import { shareCardNoteWithFamily } from '../lib/shareMoment';
import {
  checkCoworkStatus,
  createCoworkScheduleWithSarvam,
  decideWithSarvam,
  listTokenFactoryModels,
  parseDocumentWithSarvam,
  speakWithJaya,
  startVoiceCallWithSarvam,
  translateWithSarvam,
  weaveFamilyPageWithSarvam,
  writeCoworkLetterWithSarvam,
  writeFamilyThreadWithSarvam,
  writeNudgeWithSarvam,
  writeWeeklyLetterWithSarvam,
} from '../lib/sarvam';
import { isMilestoneCompleted, type JournalEntry, type MilestoneProgress } from '../types/log';
import { useVoiceClipRecorder } from '../hooks/useVoiceClipRecorder';

type FamilyTab = 'week' | 'thennow' | 'letter';

function formatAgeLabel(months: number | null): string {
  if (months === null || !Number.isFinite(months)) return 'about the same age';
  if (months < 1) return 'a few weeks old';
  if (months < 24) {
    const whole = Math.max(1, Math.round(months));
    return `about ${whole} ${whole === 1 ? 'month' : 'months'}`;
  }
  return `about ${Math.round(months / 12)} years`;
}

function latestEntryFor(entries: JournalEntry[], entryId?: string): JournalEntry | undefined {
  if (entryId) {
    const linked = entries.find((e) => e.id === entryId);
    if (linked) return linked;
  }
  const sorted = [...entries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return sorted[0];
}

function latestAchievedMilestone(progressMap: Record<string, MilestoneProgress>): MilestoneProgress | null {
  const achieved = Object.values(progressMap).filter(isMilestoneCompleted);
  if (achieved.length === 0) return null;
  return [...achieved].sort(
    (a, b) => new Date(b.achievedAt).getTime() - new Date(a.achievedAt).getTime(),
  )[0];
}

export const FamilyCircleScreen: React.FC = () => {
  const {
    profile,
    entries,
    progressMap,
    pushToast,
    hasSampleData,
    sampleRevision,
    clearSampleData,
    voiceAgentConfigured,
  } = useLog();
  const [tab, setTab] = useState<FamilyTab>('week');

  const weekKey = useMemo(() => getWeekKey(), []);
  const weekRange = useMemo(() => formatWeekRange(weekKey), [weekKey]);
  const ageMonths = useMemo(() => calculateAgeMonths(profile.dob), [profile.dob]);
  const ageLabel = useMemo(() => formatChildAge(profile.dob) ?? '', [profile.dob]);
  const childName = profile.childName.trim();

  const question = useMemo(() => pickWeeklyQuestion(weekKey, ageMonths), [weekKey, ageMonths]);
  const questionText = useMemo(() => fillQuestion(question.text, childName), [question, childName]);

  const [members, setMembers] = useState<FamilyMember[]>(() => loadFamilyMembers(profile));
  const [voices, setVoices] = useState<FamilyVoice[]>(() => loadFamilyVoices());
  const [pages, setPages] = useState<FamilyPage[]>(() => loadFamilyPages());
  const [thenNowPages, setThenNowPages] = useState<ThenNowPage[]>(() => loadThenNowPages());

  const weekVoices = useMemo(
    () => voicesForWeek(voices, weekKey, question.id),
    [voices, weekKey, question.id],
  );
  const currentPage = useMemo(() => {
    const found = pages.filter((p) => p.weekKey === weekKey && p.questionId === question.id);
    return found.length > 0 ? found[found.length - 1] : null;
  }, [pages, weekKey, question.id]);

  // ------------------------------------------------------------ Jaya's nudge
  const todayKey = useMemo(() => localDateKey(), []);
  const lastEntryAt = useMemo(() => {
    const sorted = [...entries].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return sorted[0]?.createdAt ?? null;
  }, [entries]);
  const nudgeCandidate = useMemo(
    () =>
      pickNudgeCandidate({
        childName,
        ageMonths,
        todayKey,
        weekKey,
        voicesThisWeek: weekVoices.length,
        hasPageThisWeek: Boolean(currentPage),
        lastEntryAt,
        progressMap,
        hasThenNow: thenNowPages.length > 0,
      }),
    [
      childName,
      ageMonths,
      todayKey,
      weekKey,
      weekVoices.length,
      currentPage,
      lastEntryAt,
      progressMap,
      thenNowPages.length,
    ],
  );
  const [nudge, setNudge] = useState<{ title: string; body: string } | null>(null);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [notifState, setNotifState] = useState<NotificationState>(() => notificationState());
  const nudgeFiredRef = useRef(false);

  useEffect(() => {
    if (nudgeFiredRef.current || !nudgeCandidate || !nudgeAllowedToday(todayKey)) return;
    nudgeFiredRef.current = true;
    const local = { title: nudgeCandidate.title, body: nudgeCandidate.body };
    setNudge(local);
    saveLastNudge({ dateKey: todayKey, reason: nudgeCandidate.reason });
    const languageCode = profile.languageCode || 'en-IN';
    void writeNudgeWithSarvam(buildNudgeRequest(nudgeCandidate, childName, languageCode)).then((res) => {
      const final = res.ok ? { title: res.title, body: res.body } : local;
      if (res.ok) setNudge(final);
      if (notificationState() === 'granted' && !isQuietHour()) {
        showNudgeNotification(final.title, final.body);
      }
    });
  }, [nudgeCandidate, todayKey, childName, profile.languageCode]);

  const enableNotifications = useCallback(async () => {
    const next = await requestNotificationPermission();
    setNotifState(next);
    if (next === 'granted' && nudge) showNudgeNotification(nudge.title, nudge.body);
  }, [nudge]);

  // ------------------------------------------------------- Jaya's pen (Token Factory)
  const [pen, setPen] = useState<string>(() => loadJayaPen());
  const [pens, setPens] = useState<JayaPen[]>(JAYA_PENS);
  const [penOpen, setPenOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void listTokenFactoryModels().then((models) => {
      if (cancelled || !models || models.length === 0) return;
      const byId = new Map(models.map((m) => [m.id, m.name]));
      const next = JAYA_PENS.filter((p) => byId.has(p.id)).map((p) => ({
        ...p,
        label: byId.get(p.id) || p.label,
      }));
      if (next.length > 0) setPens(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // ----------------------------------------------------------- Sunday letter
  const [letters, setLetters] = useState<WeeklyLetter[]>(() => loadWeeklyLetters());

  // Re-sync Family Circle lists whenever sample data is seeded or cleared.
  useEffect(() => {
    setMembers(loadFamilyMembers(profile));
    setVoices(loadFamilyVoices());
    setPages(loadFamilyPages());
    setThenNowPages(loadThenNowPages());
    setLetters(loadWeeklyLetters());
  }, [sampleRevision, profile]);
  const weekEntries = useMemo(() => entriesForWeek(entries, weekKey), [entries, weekKey]);
  const currentLetter = useMemo(() => {
    const found = letters.filter((l) => l.weekKey === weekKey);
    return found.length > 0 ? found[found.length - 1] : null;
  }, [letters, weekKey]);
  const [letterBusy, setLetterBusy] = useState(false);
  const [letterReading, setLetterReading] = useState(false);
  const [coworkReady, setCoworkReady] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);

  // Cowork (Indus) writes the letter when the server has COWORK_AGENT_ID; the
  // app falls back to Sarvam 105B, then to the letter on this device.
  useEffect(() => {
    let cancelled = false;
    void checkCoworkStatus().then((ready) => {
      if (!cancelled) setCoworkReady(ready);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const writeLetter = useCallback(async () => {
    if (letterBusy) return;
    setLetterBusy(true);
    const local = localWeeklyLetter(childName, weekEntries);
    let subject = local.subject;
    let letter = local.letter;
    let source: WeeklyLetter['source'] = 'local';
    const request = {
      childName,
      ageLabel,
      weekRange,
      entries: buildWeeklyLetterEntries(weekEntries),
      languageCode: profile.languageCode || 'en-IN',
    };
    if (coworkReady) {
      const cowork = await writeCoworkLetterWithSarvam(request);
      if (cowork.ok) {
        subject = cowork.subject || local.subject;
        letter = cowork.letter;
        source = 'cowork';
      }
    }
    if (source === 'local') {
      const res = await writeWeeklyLetterWithSarvam(request);
      if (res.ok) {
        subject = res.subject || local.subject;
        letter = res.letter;
        source = 'ai';
      }
    }
    const next: WeeklyLetter = {
      id: buildFamilyPageId('letter', Date.now()),
      weekKey,
      weekRange,
      subject,
      letter,
      entryCount: weekEntries.length,
      createdAt: new Date().toISOString(),
      source,
    };
    setLetters(addWeeklyLetter(next));
    recordLocalFunnelEvent('letter_written');
    setLetterBusy(false);
    pushToast({
      title: source === 'local' ? 'Letter kept on this device' : 'Letter written',
      subtitle:
        source === 'cowork'
          ? 'Your Cowork agent wrote this week’s letter.'
          : source === 'ai'
            ? 'This week, in a letter for the family.'
            : 'Sarvam was not reachable, so the week is kept as it was.',
      tone: 'meadow',
    });
  }, [letterBusy, coworkReady, childName, weekEntries, ageLabel, weekRange, profile.languageCode, weekKey, pushToast]);

  const setUpCoworkReminder = useCallback(async () => {
    if (scheduleBusy) return;
    setScheduleBusy(true);
    const res = await createCoworkScheduleWithSarvam({ childName });
    setScheduleBusy(false);
    if (res.ok) {
      pushToast({
        title: 'Sunday reminder set in Cowork',
        subtitle: res.nextFireAt
          ? `Next run: ${new Date(res.nextFireAt).toLocaleString('en-IN')}`
          : 'Every Sunday, 19:00 IST.',
        tone: 'meadow',
      });
    } else {
      pushToast({
        title: 'Could not set the Cowork reminder',
        subtitle: 'Check the Cowork agent id and key on the server.',
        tone: 'coral',
      });
    }
  }, [scheduleBusy, childName, pushToast]);

  const readLetterAloud = useCallback(async () => {
    if (!currentLetter || letterReading) return;
    setLetterReading(true);
    await speakWithJaya(`${currentLetter.subject}. ${currentLetter.letter}`, profile.languageCode || 'en-IN');
    setLetterReading(false);
  }, [currentLetter, letterReading, profile.languageCode]);

  const shareLetter = useCallback(async () => {
    if (!currentLetter) return;
    const result = await shareCardNoteWithFamily(currentLetter.subject || 'Letter', currentLetter.letter);
    if (result.method === 'copied') {
      pushToast({ title: 'Letter copied', subtitle: 'Paste it wherever the family talks.', tone: 'meadow' });
    }
  }, [currentLetter, pushToast]);

  // ------------------------------------------------------------ adding a voice
  const recorder = useVoiceClipRecorder();
  const [speakingAs, setSpeakingAs] = useState<FamilyMember | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [savingVoice, setSavingVoice] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRelation, setNewMemberRelation] = useState<string>('Ajji');

  const saveVoice = useCallback(
    async (member: FamilyMember, rawText: string) => {
      const text = cleanVoiceText(rawText);
      if (!text) return;
      const pageLanguage = profile.languageCode || 'en-IN';
      const speakerLanguage = member.languageCode || pageLanguage;
      // Mayura / Sarvam Translate: a voice in another language is kept as spoken,
      // and the same words are translated into the page language for the weave.
      let sharedText: string | undefined;
      if (speakerLanguage !== pageLanguage) {
        const translated = await translateWithSarvam(text, speakerLanguage, pageLanguage);
        if (translated && translated.trim()) sharedText = cleanVoiceText(translated);
      }
      const voice: FamilyVoice = {
        id: buildFamilyPageId('voice', Date.now()),
        questionId: question.id,
        weekKey,
        speakerId: member.id,
        speakerName: member.name,
        relation: member.relation,
        text,
        ...(sharedText ? { sharedText } : {}),
        languageCode: speakerLanguage,
        createdAt: new Date().toISOString(),
      };
      setVoices(addFamilyVoice(voice));
      recordLocalFunnelEvent('family_voice_added');
      setTypedAnswer('');
      setSpeakingAs(null);
      recorder.clearError();
      pushToast({ title: `${member.name}’s voice is in`, subtitle: 'It will be part of this week’s page.', tone: 'meadow' });
    },
    [question.id, weekKey, profile.languageCode, recorder, pushToast],
  );

  const handleMicTap = useCallback(
    async (member: FamilyMember) => {
      if (!speakingAs || speakingAs.id !== member.id) {
        setSpeakingAs(member);
        recorder.clearError();
        return;
      }
      if (recorder.state === 'idle') {
        await recorder.start();
        return;
      }
      if (recorder.state === 'recording') {
        const text = await recorder.stop(member.languageCode || profile.languageCode, [childName, member.name]);
        if (text) void saveVoice(member, text);
      }
    },
    [speakingAs, recorder, profile.languageCode, childName, saveVoice],
  );

  const addMember = useCallback(() => {
    const name = newMemberName.trim().slice(0, 30);
    if (!name) return;
    const member: FamilyMember = {
      id: buildFamilyPageId('member', Date.now()),
      name,
      relation: newMemberRelation,
      languageCode: profile.languageCode || 'en-IN',
    };
    setMembers(addFamilyMember(member, members));
    setNewMemberName('');
  }, [newMemberName, newMemberRelation, profile.languageCode, members]);

  // ------------------------------------------------------------- weaving a page
  const [weaving, setWeaving] = useState(false);
  const [reading, setReading] = useState(false);

  const weavePage = useCallback(async () => {
    if (weaving || weekVoices.length === 0) return;
    setWeaving(true);
    let title = '';
    let page = '';
    let source: 'ai' | 'local' = 'ai';
    const result = await weaveFamilyPageWithSarvam({
      kind: 'weave',
      languageCode: profile.languageCode || 'en-IN',
      childName,
      question: questionText,
      voices: toVoicePayload(weekVoices),
      model: pen,
    });
    if (result.ok) {
      title = result.title || 'Around the table';
      page = result.page;
    } else {
      const local = localWeave(weekVoices);
      title = local.title;
      page = local.page;
      source = 'local';
    }
    const next: FamilyPage = {
      id: buildFamilyPageId('page', Date.now()),
      questionId: question.id,
      weekKey,
      title,
      page,
      voiceIds: weekVoices.map((v) => v.id),
      createdAt: new Date().toISOString(),
      source,
    };
    setPages(addFamilyPage(next));
    recordLocalFunnelEvent('page_woven');
    setWeaving(false);
    pushToast({
      title: source === 'ai' ? 'Family page woven' : 'Family page kept on this device',
      subtitle:
        source === 'ai'
          ? 'Every voice is on the page. Read it aloud at dinner.'
          : 'Sarvam was not reachable, so every voice is kept exactly as it was said.',
      tone: 'meadow',
    });
  }, [weaving, weekVoices, profile.languageCode, childName, questionText, question.id, weekKey, pen, pushToast]);

  const readPageAloud = useCallback(async () => {
    if (!currentPage || reading) return;
    setReading(true);
    await speakWithJaya(`${currentPage.title}. ${currentPage.page}`, profile.languageCode || 'en-IN');
    setReading(false);
  }, [currentPage, reading, profile.languageCode]);

  const sharePage = useCallback(async () => {
    if (!currentPage) return;
    const result = await shareCardNoteWithFamily(`${currentPage.title} · ${childName || 'LOG'}`, currentPage.page);
    if (result.method === 'copied') {
      pushToast({ title: 'Page copied', subtitle: 'Paste it anywhere the family talks.', tone: 'meadow' });
    }
  }, [currentPage, childName, pushToast]);

  // ---------------------------------------------------------------- then & now
  const achieved = useMemo(() => latestAchievedMilestone(progressMap), [progressMap]);
  const anchorMilestone = useMemo(() => {
    if (achieved) {
      const found = getMilestoneById(achieved.questId);
      if (found) return found;
    }
    const startIdx = MILESTONE_CATALOG.findIndex(
      (m) => ageMonths !== null && ageMonths <= m.avgWindowMonths[1] + 2,
    );
    return MILESTONE_CATALOG[Math.max(0, startIdx)] ?? MILESTONE_CATALOG[0];
  }, [achieved, ageMonths]);

  const elderQuestion = useMemo(() => pickElderQuestion(weekKey, anchorMilestone.id), [weekKey, anchorMilestone.id]);
  const [prismQuestionId, setPrismQuestionId] = useState<string | null>(null);
  const chosenElderQuestion = useMemo(
    () =>
      (prismQuestionId ? THEN_NOW_QUESTIONS.find((q) => q.id === prismQuestionId) : undefined) ??
      elderQuestion,
    [prismQuestionId, elderQuestion],
  );

  const childEntry = useMemo(
    () => latestEntryFor(entries, achieved?.linkedEntryId),
    [entries, achieved],
  );
  const childAgeAtMoment = achieved?.ageAtAchievementMonths ?? ageMonths;
  const childAgeLabel = useMemo(() => formatAgeLabel(childAgeAtMoment), [childAgeAtMoment]);

  // Sarvam Prism: a choice with a probability for each option — which elder
  // question fits this child right now. The local rule stays as the fallback.
  useEffect(() => {
    if (tab !== 'thennow' || prismQuestionId) return;
    let cancelled = false;
    const criteria: Record<string, string> = {};
    for (const q of THEN_NOW_QUESTIONS) criteria[q.id] = q.text;
    const state = `Child is ${ageLabel || 'a young child'}. Just reached: ${anchorMilestone.title} (${
      anchorMilestone.avgWindowLabel
    }). Recent moment: ${childEntry?.transcript?.slice(0, 300) || 'none logged'}. Pick the one question to ask an elder about their own childhood at the same age.`;
    void decideWithSarvam(state, {
      question_pick: {
        type: 'choice',
        instructions: 'Choose the single elder question that pairs best with what this child has just done.',
        criteria,
      },
    }).then((answers) => {
      if (cancelled) return;
      const choice = answers?.question_pick?.choice;
      if (choice && THEN_NOW_QUESTIONS.some((q) => q.id === choice)) setPrismQuestionId(choice);
    });
    return () => {
      cancelled = true;
    };
  }, [tab, prismQuestionId, ageLabel, anchorMilestone, childEntry]);

  const [childMomentText, setChildMomentText] = useState(() => childEntry?.transcript?.trim() ?? '');
  useEffect(() => {
    setChildMomentText((current) => current || childEntry?.transcript?.trim() || '');
  }, [childEntry]);

  const [elder, setElder] = useState<FamilyMember | null>(null);
  const [elderAnswer, setElderAnswer] = useState('');
  const [elderAgeLabel, setElderAgeLabel] = useState('');
  const [thread, setThread] = useState('');
  const [threadSource, setThreadSource] = useState<'ai' | 'local'>('ai');
  const [writingThread, setWritingThread] = useState(false);
  const elderRecorder = useVoiceClipRecorder();

  // Sarvam Vision (Document AI): an old letter, diary page or school report the
  // elder kept becomes the elder's memory without any typing.
  const elderDocInputRef = useRef<HTMLInputElement | null>(null);
  const [elderDocBusy, setElderDocBusy] = useState(false);

  const handleElderDoc = useCallback(
    async (file: File | null | undefined) => {
      if (!file || elderDocBusy) return;
      setElderDocBusy(true);
      const result = await parseDocumentWithSarvam(file, profile.languageCode || 'en-IN');
      setElderDocBusy(false);
      if (result.ok && result.text.trim()) {
        setElderAnswer(cleanVoiceText(result.text));
        pushToast({
          title: 'Old page read',
          subtitle: 'Check the words, then join the two childhoods.',
          tone: 'meadow',
        });
      } else {
        pushToast({
          title: 'Could not read that page',
          subtitle: 'Try a clearer photo, or type the memory.',
          tone: 'coral',
        });
      }
      if (elderDocInputRef.current) elderDocInputRef.current.value = '';
    },
    [elderDocBusy, profile.languageCode, pushToast],
  );

  const handleElderMicTap = useCallback(async () => {
    if (!elder) return;
    if (elderRecorder.state === 'idle') {
      await elderRecorder.start();
      return;
    }
    if (elderRecorder.state === 'recording') {
      const text = await elderRecorder.stop(elder.languageCode || profile.languageCode, [elder.name, childName]);
      if (text) setElderAnswer(text);
    }
  }, [elder, elderRecorder, profile.languageCode, childName]);

  const writeThread = useCallback(async () => {
    if (writingThread) return;
    const childText = cleanVoiceText(childMomentText);
    const elderText = cleanVoiceText(elderAnswer);
    if (!childText || !elderText || !elder) return;
    setWritingThread(true);
    const effectiveElderAge = elderAgeLabel.trim() || childAgeLabel;
    const result = await writeFamilyThreadWithSarvam({
      kind: 'thread',
      languageCode: profile.languageCode || 'en-IN',
      childName,
      question: chosenElderQuestion.text,
      childText,
      childAgeLabel,
      elderName: elder.name,
      elderRelation: elder.relation,
      elderText,
      elderAgeLabel: effectiveElderAge,
    });
    if (result.ok) {
      setThread(result.thread);
      setThreadSource('ai');
    } else {
      setThread(localThread(childName, childAgeLabel, elder.name, effectiveElderAge));
      setThreadSource('local');
    }
    setWritingThread(false);
  }, [
    writingThread,
    childMomentText,
    elderAnswer,
    elder,
    elderAgeLabel,
    childAgeLabel,
    profile.languageCode,
    childName,
    chosenElderQuestion.text,
  ]);

  const saveThenNow = useCallback(() => {
    if (!elder || !thread) return;
    const effectiveElderAge = elderAgeLabel.trim() || childAgeLabel;
    const pair: ThenNowPage = {
      id: buildFamilyPageId('thennow', Date.now()),
      questionId: chosenElderQuestion.id,
      question: chosenElderQuestion.text,
      childText: cleanVoiceText(childMomentText),
      childAgeLabel,
      elderName: elder.name,
      elderRelation: elder.relation,
      elderText: cleanVoiceText(elderAnswer),
      elderAgeLabel: effectiveElderAge,
      thread,
      createdAt: new Date().toISOString(),
      source: threadSource,
    };
    setThenNowPages(addThenNowPage(pair));
    setThread('');
    setElderAnswer('');
    setElderAgeLabel('');
    pushToast({ title: 'Two childhoods saved', subtitle: 'It sits beside the child’s moment in the book.', tone: 'meadow' });
  }, [
    elder,
    thread,
    elderAgeLabel,
    childAgeLabel,
    chosenElderQuestion.id,
    chosenElderQuestion.text,
    childMomentText,
    elderAnswer,
    threadSource,
    pushToast,
  ]);

  // --------------------------------------------------------- Jaya calls (Voice Agents)
  const [callPhone, setCallPhone] = useState('');
  const [calling, setCalling] = useState(false);
  const [callNote, setCallNote] = useState<string | null>(null);

  const callElder = useCallback(async () => {
    if (calling) return;
    setCalling(true);
    setCallNote(null);
    const res = await startVoiceCallWithSarvam({ phoneNumber: callPhone });
    setCalling(false);
    if (res.ok) {
      setCallNote(
        `Jaya is ringing. When ${elder ? elder.name : 'they'} pick up, she asks: “${chosenElderQuestion.text}”`,
      );
      pushToast({
        title: 'Jaya is calling',
        subtitle: 'After the call, type or speak the answer here.',
        tone: 'meadow',
      });
      return;
    }
    if (res.code === 'VOICE_AGENT_NOT_CONFIGURED') {
      setCallNote(
        'Voice Agents is not set up yet. Add SARVAM_ORG_ID, SARVAM_WORKSPACE_ID, SARVAM_VOICE_APP_ID, SARVAM_VOICE_CONNECTION_ID and SARVAM_VOICE_AGENT_NUMBER to .env, then restart.',
      );
    } else if (res.code === 'INVALID_PHONE_NUMBER') {
      setCallNote('Use the full number with the country code, for example +919876543210.');
    } else {
      setCallNote('The call could not be started. The server log has the Sarvam reason.');
    }
  }, [calling, callPhone, elder, chosenElderQuestion.text, pushToast]);

  const [askingAloud, setAskingAloud] = useState(false);
  const askElderQuestionAloud = useCallback(async () => {
    if (askingAloud) return;
    setAskingAloud(true);
    await speakWithJaya(chosenElderQuestion.text, profile.languageCode || 'en-IN');
    setAskingAloud(false);
  }, [askingAloud, chosenElderQuestion.text, profile.languageCode]);

  const canAddMoreVoices = weekVoices.length < MAX_VOICES_PER_PAGE;

  return (
    <main className="flex-1 px-4 md:px-6 lg:px-8 pt-4 md:pt-6 pb-28 lg:pb-32">
      <div className="max-w-2xl md:max-w-3xl lg:max-w-5xl mx-auto">
        <div className="lg:max-w-3xl lg:mx-auto">
          <header className="mb-4 rounded-3xl border border-outline-variant surface-baked p-4 md:p-5 shadow-xs">
            <h1 className="font-storybook text-2xl sm:text-3xl font-bold text-ink-black leading-tight">
              One question. Every voice. One page.
            </h1>
            <p className="font-friendly text-sm text-on-surface-variant mt-1">
              One question a week for {childName || 'your little one'}’s book.
            </p>
          </header>

          {hasSampleData && (
            <div className="mb-4 px-4 py-2 rounded-2xl bg-sun-gold-light dark:bg-[#1E1B4B] border border-sun-gold/55 text-on-sun-gold dark:text-[#FDE68A] font-friendly text-xs font-semibold shadow-xs flex items-center justify-between gap-3 flex-wrap">
              <span>Showing sample family voices, Then &amp; Now, and letter.</span>
              <button
                type="button"
                onClick={() => void clearSampleData()}
                className="font-friendly text-xs font-bold underline hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green rounded-sm"
              >
                Clear sample data
              </button>
            </div>
          )}

          <div
            className="chip-neu-recessed grid grid-cols-3 gap-2 p-1.5 rounded-[22px] mb-4 md:mb-6"
            role="tablist"
            aria-label="Family"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'week'}
              onClick={() => setTab('week')}
              className={`min-h-[44px] px-2 sm:px-3 rounded-2xl font-friendly text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                tab === 'week'
                  ? 'chip-neu-pressed text-meadow-green'
                  : 'chip-neu-raised text-ink-black'
              }`}
            >
              This week
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'thennow'}
              onClick={() => setTab('thennow')}
              className={`min-h-[44px] px-2 sm:px-3 rounded-2xl font-friendly text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                tab === 'thennow'
                  ? 'chip-neu-pressed text-meadow-green'
                  : 'chip-neu-raised text-ink-black'
              }`}
            >
              Then &amp; Now
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'letter'}
              onClick={() => setTab('letter')}
              className={`min-h-[44px] px-2 sm:px-3 rounded-2xl font-friendly text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2 ${
                tab === 'letter'
                  ? 'chip-neu-pressed text-meadow-green'
                  : 'chip-neu-raised text-ink-black'
              }`}
            >
              Letter
            </button>
          </div>
        </div>

        {tab === 'week' ? (
          <section aria-label="This week’s family page" className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="rounded-3xl border border-outline-variant bg-cream-card p-5 shadow-xs">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                  This week{weekRange ? ` · ${weekRange}` : ''}
                </p>
                <p className="font-storybook text-xl sm:text-2xl font-bold text-ink-black mt-2 leading-snug">
                  {questionText}
                </p>
              </div>
              <div className="hidden lg:block rounded-2xl border border-outline-variant surface-baked px-3.5 py-2 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-friendly text-xs text-on-surface-variant truncate">
                    <strong className="font-bold uppercase tracking-wide">Jaya’s pen</strong> ·{' '}
                    {pens.find((p) => p.id === pen)?.label ?? 'Sarvam 105B'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPenOpen((v) => !v)}
                    aria-expanded={penOpen}
                    className="min-h-[44px] px-3 rounded-xl font-friendly text-xs font-bold text-meadow-green hover:bg-surface-low cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
                  >
                    {penOpen ? 'Done' : 'Change'}
                  </button>
                </div>
                {penOpen && (
                  <label className="mt-2 flex items-center gap-2 font-friendly text-xs text-on-surface-variant">
                    <span className="font-bold uppercase tracking-wide whitespace-nowrap shrink-0">Model</span>
                    <select
                      value={pen}
                      onChange={(e) => {
                        setPen(e.target.value);
                        saveJayaPen(e.target.value);
                      }}
                      aria-label="Which model writes the page"
                      className="min-h-[44px] flex-1 min-w-0 rounded-2xl border border-outline-variant bg-cream-card px-2 font-friendly text-xs text-ink-black"
                    >
                      {pens.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} — {p.note}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="hidden lg:block">
                {weekVoices.length === 0 ? (
                  <p className="rounded-3xl border border-outline-variant surface-baked px-5 py-3.5 text-center font-friendly text-sm font-semibold text-on-surface-variant shadow-xs">
                    {members.length === 0
                      ? 'Add a family member and voice on the right.'
                      : 'Add one voice on the right to weave this page.'}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => void weavePage()}
                    disabled={weaving}
                    className="w-full min-h-[52px] rounded-3xl bg-ink-black text-on-ink-black font-friendly text-base font-bold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                    {weaving ? 'Jaya is threading the voices…' : 'Weave this week’s page'}
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="rounded-3xl border border-outline-variant bg-cream-card p-4 md:p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="font-friendly text-sm font-bold text-ink-black">
                  Voices this week ({weekVoices.length}/{MAX_VOICES_PER_PAGE})
                </h2>
                {currentPage && (
                  <span className="font-friendly text-xs font-bold text-meadow-green inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> woven
                  </span>
                )}
              </div>

              {weekVoices.length === 0 ? (
                <p className="font-friendly text-sm text-on-surface-variant">
                  {members.length === 0
                    ? 'Add a name below to start.'
                    : 'Tap a name to add a voice.'}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {weekVoices.map((voice) => (
                    <li
                      key={voice.id}
                      className="rounded-2xl bg-surface-low px-3 py-2 flex items-start gap-2"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-friendly text-xs font-bold text-meadow-green">
                          {voice.speakerName}
                          {voice.relation ? ` · ${voice.relation}` : ''}
                        </p>
                        <p className="font-friendly text-sm text-ink-black break-words">“{voice.text}”</p>
                        {voice.sharedText && voice.sharedText !== voice.text && (
                          <p className="font-friendly text-xs text-on-surface-variant mt-1">
                            In your page language: {voice.sharedText}
                          </p>
                        )}
                      </div>
                      {!currentPage && (
                        <button
                          type="button"
                          onClick={() => setVoices(removeFamilyVoice(voice.id))}
                          aria-label={`Remove ${voice.speakerName}’s voice`}
                          className="min-w-[44px] min-h-[44px] -mr-1.5 -my-1 flex items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {canAddMoreVoices && (
                <div className="mt-3">
                  <div className="flex flex-wrap gap-2">
                    {members.map((member) => {
                      const chosen = speakingAs?.id === member.id;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => void handleMicTap(member)}
                          className={`min-h-[44px] px-3 rounded-2xl font-friendly text-sm font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                            chosen
                              ? 'bg-meadow-light text-meadow-green border-meadow-green'
                              : 'bg-cream-card text-ink-black border-outline-variant'
                          }`}
                        >
                          {chosen && recorder.state === 'recording' ? (
                            <Square className="w-4 h-4" />
                          ) : (
                            <Mic className="w-4 h-4" />
                          )}
                          {member.name}
                          {member.relation ? ` · ${member.relation}` : ''}
                        </button>
                      );
                    })}
                  </div>

                  {speakingAs && (
                    <div className="mt-3 rounded-2xl border border-meadow-green/40 bg-meadow-light/40 p-3">
                      <p className="font-friendly text-sm font-bold text-ink-black">
                        {recorder.state === 'recording'
                          ? `${speakingAs.name} is speaking… tap again when done.`
                          : recorder.state === 'transcribing'
                            ? 'Listening back to the clip…'
                            : `${speakingAs.name}’s answer`}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => void handleMicTap(speakingAs)}
                          disabled={recorder.state === 'transcribing'}
                          className="min-h-[44px] px-4 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                        >
                          {recorder.state === 'recording' ? (
                            <>
                              <Square className="w-4 h-4" /> Tap to finish
                            </>
                          ) : (
                            <>
                              <Mic className="w-4 h-4" /> Tap to speak
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            recorder.cancel();
                            setSpeakingAs(null);
                          }}
                          className="min-h-[44px] px-3 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                      {recorder.error && (
                        <p className="font-friendly text-xs text-coral-joy mt-2">{recorder.error}</p>
                      )}
                      <label className="block mt-3">
                        <span className="font-friendly text-xs font-bold text-on-surface-variant">
                          Or type {speakingAs.name}’s answer
                        </span>
                        <textarea
                          value={typedAnswer}
                          onChange={(e) => setTypedAnswer(e.target.value)}
                          rows={2}
                          maxLength={600}
                          placeholder="One sentence is enough."
                          className="mt-1 w-full rounded-2xl border border-outline-variant bg-cream-card px-3 py-2 font-friendly text-sm text-ink-black"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!typedAnswer.trim() || savingVoice}
                        onClick={() => {
                          setSavingVoice(true);
                          void saveVoice(speakingAs, typedAnswer).finally(() => setSavingVoice(false));
                        }}
                        className="mt-2 min-h-[44px] px-4 rounded-2xl bg-ink-black text-on-ink-black font-friendly text-sm font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Add {speakingAs.name}’s voice
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-outline-variant/70">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant mb-2">
                  Add someone to the circle
                </p>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Name"
                    maxLength={30}
                    aria-label="Family member name"
                    className="min-h-[44px] flex-1 min-w-[120px] rounded-2xl border border-outline-variant bg-cream-card px-3 font-friendly text-sm text-ink-black"
                  />
                  <select
                    value={newMemberRelation}
                    onChange={(e) => setNewMemberRelation(e.target.value)}
                    aria-label="Relation"
                    className="min-h-[44px] rounded-2xl border border-outline-variant bg-cream-card px-3 font-friendly text-sm text-ink-black"
                  >
                    {SUGGESTED_RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addMember}
                    disabled={!newMemberName.trim()}
                    className="min-h-[44px] px-4 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:hidden rounded-2xl border border-outline-variant surface-baked px-3.5 py-2 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-friendly text-xs text-on-surface-variant truncate">
                  <strong className="font-bold uppercase tracking-wide">Jaya’s pen</strong> ·{' '}
                  {pens.find((p) => p.id === pen)?.label ?? 'Sarvam 105B'}
                </span>
                <button
                  type="button"
                  onClick={() => setPenOpen((v) => !v)}
                  aria-expanded={penOpen}
                  className="min-h-[44px] px-3 rounded-xl font-friendly text-xs font-bold text-meadow-green hover:bg-surface-low cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
                >
                  {penOpen ? 'Done' : 'Change'}
                </button>
              </div>
              {penOpen && (
                <label className="mt-2 flex items-center gap-2 font-friendly text-xs text-on-surface-variant">
                  <span className="font-bold uppercase tracking-wide whitespace-nowrap shrink-0">Model</span>
                  <select
                    value={pen}
                    onChange={(e) => {
                      setPen(e.target.value);
                      saveJayaPen(e.target.value);
                    }}
                    aria-label="Which model writes the page"
                    className="min-h-[44px] flex-1 min-w-0 rounded-2xl border border-outline-variant bg-cream-card px-2 font-friendly text-xs text-ink-black"
                  >
                    {pens.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} — {p.note}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="lg:hidden">
              {weekVoices.length === 0 ? (
                <p className="rounded-3xl border border-outline-variant surface-baked px-5 py-3.5 text-center font-friendly text-sm font-semibold text-on-surface-variant shadow-xs">
                  {members.length === 0
                    ? 'Add a family member and voice above.'
                    : 'Add one voice above to weave this page.'}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => void weavePage()}
                  disabled={weaving}
                  className="w-full min-h-[52px] rounded-3xl bg-ink-black text-on-ink-black font-friendly text-base font-bold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
                >
                  <Sparkles className="w-5 h-5" />
                  {weaving ? 'Jaya is threading the voices…' : 'Weave this week’s page'}
                </button>
              )}
            </div>

            {currentPage && (
              <article className="rounded-3xl border border-meadow-green/40 bg-cream-card p-5 shadow-xs">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                  {currentPage.source === 'ai' ? 'Woven by Jaya' : 'Kept as spoken'}
                </p>
                <h2 className="font-storybook text-xl font-bold text-ink-black mt-1">{currentPage.title}</h2>
                <p className="font-friendly text-base text-ink-black mt-2 whitespace-pre-line leading-relaxed">
                  {currentPage.page}
                </p>
                <p className="font-friendly text-xs text-on-surface-variant mt-3">
                  Voices: {weekVoices.map((v) => v.speakerName).join(' · ') || '—'}
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => void readPageAloud()}
                    disabled={reading}
                    className="min-h-[44px] px-4 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> {reading ? 'Reading…' : 'Read it aloud'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void sharePage()}
                    className="min-h-[44px] px-4 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> Share the page
                  </button>
                </div>
              </article>
            )}
            </div>
          </section>
        ) : tab === 'thennow' ? (
          <section aria-label="Then and Now" className="flex flex-col gap-4 lg:gap-5">
            <div className="rounded-3xl border border-outline-variant bg-cream-card p-5 shadow-xs">
              <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                Two childhoods, one question
              </p>
              <p className="font-storybook text-xl sm:text-2xl font-bold text-ink-black mt-2 leading-snug">
                {chosenElderQuestion.text}
              </p>
              <p className="font-friendly text-xs text-on-surface-variant mt-2">
                One question to an elder about their own childhood.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-3xl border border-outline-variant bg-cream-card p-4">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                  {childName || 'The little one'} · {childAgeLabel}
                </p>
                <p className="font-friendly text-xs text-on-surface-variant mt-1">
                  From the book{childEntry ? ' (latest moment)' : ''}
                </p>
                <textarea
                  value={childMomentText}
                  onChange={(e) => setChildMomentText(e.target.value)}
                  rows={3}
                  maxLength={600}
                  placeholder={`What does ${childName || 'the child'} do now?`}
                  className="mt-2 w-full rounded-2xl border border-outline-variant bg-surface-lowest px-3 py-2 font-friendly text-sm text-ink-black"
                />
              </div>

              <div className="rounded-3xl border border-outline-variant bg-cream-card p-4">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                  An elder’s own childhood
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {members.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setElder(member)}
                      className={`min-h-[40px] px-3 rounded-2xl font-friendly text-sm font-bold border cursor-pointer ${
                        elder?.id === member.id
                          ? 'bg-meadow-light text-meadow-green border-meadow-green'
                          : 'bg-cream-card text-ink-black border-outline-variant'
                      }`}
                    >
                      {member.name}
                    </button>
                  ))}
                </div>
                {elder && (
                  <>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => void handleElderMicTap()}
                        disabled={elderRecorder.state === 'transcribing'}
                        className="min-h-[44px] px-4 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                      >
                        {elderRecorder.state === 'recording' ? (
                          <>
                            <Square className="w-4 h-4" /> Tap to finish
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" /> {elder.name} speaks
                          </>
                        )}
                      </button>
                    </div>
                    {elderRecorder.error && (
                      <p className="font-friendly text-xs text-coral-joy mt-2">{elderRecorder.error}</p>
                    )}
                    <textarea
                      value={elderAnswer}
                      onChange={(e) => setElderAnswer(e.target.value)}
                      rows={3}
                      maxLength={600}
                      placeholder={`What does ${elder.name} remember?`}
                      className="mt-2 w-full rounded-2xl border border-outline-variant bg-surface-lowest px-3 py-2 font-friendly text-sm text-ink-black"
                    />
                    <input
                      ref={elderDocInputRef}
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => void handleElderDoc(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      onClick={() => elderDocInputRef.current?.click()}
                      disabled={elderDocBusy}
                      className="mt-2 min-h-[44px] px-3 rounded-2xl border border-outline-variant font-friendly text-xs font-bold text-ink-black disabled:opacity-60 cursor-pointer"
                    >
                      {elderDocBusy ? 'Reading the old page…' : 'Read an old letter or diary page'}
                    </button>
                    <input
                      value={elderAgeLabel}
                      onChange={(e) => setElderAgeLabel(e.target.value)}
                      placeholder={`At about what age? (e.g. ${childAgeLabel.replace('about ', '')})`}
                      maxLength={40}
                      aria-label="Elder age at the memory"
                      className="mt-2 w-full min-h-[44px] rounded-2xl border border-outline-variant bg-surface-lowest px-3 font-friendly text-sm text-ink-black"
                    />
                  </>
                )}
              </div>
            </div>

            {voiceAgentConfigured ? (
              <div className="rounded-3xl border border-outline-variant bg-cream-card p-4">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                  Or let Jaya ring
                </p>
                <p className="font-friendly text-xs text-on-surface-variant mt-1">
                  Jaya calls and asks this question aloud.
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <input
                    value={callPhone}
                    onChange={(e) => setCallPhone(e.target.value)}
                    placeholder="+91…"
                    inputMode="tel"
                    aria-label="Phone number to call"
                    className="min-h-[44px] flex-1 min-w-[140px] rounded-2xl border border-outline-variant bg-surface-lowest px-3 font-friendly text-sm text-ink-black"
                  />
                  <button
                    type="button"
                    onClick={() => void callElder()}
                    disabled={calling || !elder || callPhone.trim().length < 8}
                    className="min-h-[44px] px-4 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                  >
                    <Phone className="w-4 h-4" /> {calling ? 'Ringing…' : `Call ${elder ? elder.name : 'an elder'}`}
                  </button>
                </div>
                {callNote && <p className="font-friendly text-xs text-ink-black/80 mt-2">{callNote}</p>}
              </div>
            ) : (
              <div className="rounded-3xl border border-outline-variant bg-cream-card p-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                    Hear Jaya ask aloud
                  </p>
                  <p className="font-friendly text-xs text-on-surface-variant mt-0.5">
                    Play the question together on this device, or add Sarvam Voice Agents to place phone calls.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void askElderQuestionAloud()}
                  disabled={askingAloud}
                  className="min-h-[44px] px-4 rounded-2xl border border-outline-variant bg-cream-card font-friendly text-sm font-bold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                >
                  <Volume2 className="w-4 h-4" /> {askingAloud ? 'Speaking…' : 'Hear Jaya ask'}
                </button>
              </div>
            )}

            {!elder || !childMomentText.trim() || !elderAnswer.trim() ? (
              <p className="rounded-3xl border border-outline-variant surface-baked px-5 py-3.5 text-center font-friendly text-sm font-semibold text-on-surface-variant shadow-xs">
                {!elder
                  ? 'Pick an elder above and add both memories to join them.'
                  : !elderAnswer.trim()
                    ? `Add ${elder.name}’s memory above to join the two childhoods.`
                    : 'Add the child’s memory above to join the two childhoods.'}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void writeThread()}
                disabled={writingThread}
                className="min-h-[52px] rounded-3xl bg-ink-black text-on-ink-black font-friendly text-base font-bold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                {writingThread ? 'Jaya is listening to both…' : 'Join the two childhoods'}
              </button>
            )}

            {thread && (
              <article className="rounded-3xl border border-meadow-green/40 bg-cream-card p-5 shadow-xs">
                <p className="font-storybook text-lg font-bold text-ink-black leading-snug">{thread}</p>
                <p className="font-friendly text-xs text-on-surface-variant mt-2">
                  {threadSource === 'ai' ? 'Written by Jaya' : 'Written on this device'}
                </p>
                <button
                  type="button"
                  onClick={saveThenNow}
                  className="mt-3 min-h-[44px] px-4 rounded-2xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold cursor-pointer"
                >
                  Save to the book
                </button>
              </article>
            )}

            {thenNowPages.length > 0 && (
              <div>
                <h2 className="inline-block rounded-xl border border-outline-variant surface-baked px-3 py-1 font-friendly text-sm font-bold text-ink-black mb-2 shadow-xs">
                  Saved pairs
                </h2>
                <ul className="flex flex-col gap-3">
                  {[...thenNowPages]
                    .reverse()
                    .slice(0, 6)
                    .map((pair) => (
                      <li
                        key={pair.id}
                        className="rounded-3xl border border-outline-variant bg-cream-card p-4"
                      >
                        <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                          {pair.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                          <p className="font-friendly text-sm text-ink-black">
                            <span className="font-bold text-meadow-green">
                              {childName || 'The little one'} · {pair.childAgeLabel}
                            </span>
                            <br />“{pair.childText}”
                          </p>
                          <p className="font-friendly text-sm text-ink-black">
                            <span className="font-bold text-meadow-green">
                              {pair.elderName} · {pair.elderAgeLabel}
                            </span>
                            <br />“{pair.elderText}”
                          </p>
                        </div>
                        <p className="font-storybook text-sm font-bold text-ink-black mt-2">{pair.thread}</p>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </section>
        ) : (
          <section aria-label="Letter" className="flex flex-col gap-4 lg:max-w-3xl lg:mx-auto">
            <div className="rounded-3xl border border-outline-variant bg-cream-card p-5 shadow-xs">
              <p className="font-friendly text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                Letter{weekRange ? ` · ${weekRange}` : ''}
              </p>
              <p className="font-storybook text-xl sm:text-2xl font-bold text-ink-black mt-2 leading-snug">
                This week, in a letter for the family.
              </p>
              <p className="font-friendly text-xs text-on-surface-variant mt-2">
                {weekEntries.length === 0
                  ? 'Quiet week. The letter can still be written.'
                  : `${weekEntries.length} ${weekEntries.length === 1 ? 'moment was' : 'moments were'} saved this week.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void writeLetter()}
              disabled={letterBusy}
              className="min-h-[52px] rounded-3xl bg-ink-black text-on-ink-black font-friendly text-base font-bold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              {letterBusy ? 'Jaya is writing the letter…' : 'Write this week’s letter'}
            </button>

            {coworkReady && (
              <button
                type="button"
                onClick={() => void setUpCoworkReminder()}
                disabled={scheduleBusy}
                className="min-h-[44px] px-4 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <CalendarClock className="w-4 h-4" />
                {scheduleBusy ? 'Setting the reminder…' : 'Schedule weekly letter reminder'}
              </button>
            )}

            {currentLetter && (
              <article className="rounded-3xl border border-meadow-green/40 bg-cream-card p-5 shadow-xs">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                  {currentLetter.source === 'cowork'
                    ? 'Written with Cowork'
                    : currentLetter.source === 'ai'
                      ? 'Written by Jaya'
                      : 'Kept as it happened'}
                </p>
                <h2 className="font-storybook text-xl font-bold text-ink-black mt-1">{currentLetter.subject}</h2>
                <p className="font-friendly text-base text-ink-black mt-2 whitespace-pre-line leading-relaxed">
                  {currentLetter.letter}
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => void readLetterAloud()}
                    disabled={letterReading}
                    className="min-h-[44px] px-4 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> {letterReading ? 'Reading…' : 'Read letter aloud'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void shareLetter()}
                    className="min-h-[44px] px-4 rounded-2xl border border-outline-variant font-friendly text-sm font-bold text-ink-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> Share letter
                  </button>
                </div>
              </article>
            )}
          </section>
        )}

        {nudge && !nudgeDismissed && (
          <div className="mt-6 lg:max-w-3xl lg:mx-auto rounded-3xl border border-meadow-green/40 surface-baked p-4 shadow-xs">
            <div className="flex items-start gap-2">
              <Bell className="w-5 h-5 text-meadow-green shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-friendly text-xs font-bold uppercase tracking-wide text-meadow-green">
                  Jaya’s nudge for today
                </p>
                <p className="font-friendly text-sm font-bold text-ink-black mt-0.5">{nudge.title}</p>
                <p className="font-friendly text-sm text-ink-black/85">{nudge.body}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {notifState === 'default' && (
                    <button
                      type="button"
                      onClick={() => void enableNotifications()}
                      className="min-h-[40px] px-3 rounded-2xl border border-outline-variant bg-cream-card font-friendly text-xs font-bold text-ink-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                    >
                      Turn on phone notifications
                    </button>
                  )}
                  {notifState === 'granted' && (
                    <button
                      type="button"
                      onClick={() => showNudgeNotification(nudge.title, nudge.body)}
                      className="min-h-[40px] px-3 rounded-2xl border border-outline-variant bg-cream-card font-friendly text-xs font-bold text-ink-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                    >
                      Send it again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNudgeDismissed(true)}
                    className="min-h-[40px] px-3 rounded-2xl font-friendly text-xs font-bold text-on-surface-variant cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green focus-visible:ring-offset-2"
                  >
                    Not now
                  </button>
                </div>
                {notifState === 'denied' && (
                  <p className="font-friendly text-xs text-on-surface-variant mt-1">
                    Notifications are blocked in your browser settings.
                  </p>
                )}
                {notifState === 'unsupported' && (
                  <p className="font-friendly text-xs text-on-surface-variant mt-1">
                    This browser cannot show phone notifications; the nudge stays here.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNudgeDismissed(true)}
                aria-label="Dismiss nudge"
                className="p-2 rounded-xl text-on-surface-variant hover:bg-surface-container cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-meadow-green"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
