# Post-launch TODO

Items deliberately left out of the first release. Each needs its own branch.

## Instant feedback per question in practice mode

**Now:** practice is answer-then-review, like the Flutter app. The generated
set (`POST /questions/generate`) has no answer key or explanations; they come
only from `POST /practice/:sessionId/submit`, which can be called once per set.

**Wanted:** in practice mode, show correct/wrong and the explanation right
after each answer.

**When / how:**
- Implement **after `feature/bilingual-questions` is merged** (it changes the
  same question code), as a **separate backend branch**.
- Backend: e.g. a per-question check endpoint for practice sessions
  (`POST /practice/:sessionId/check {questionId, optionIndex}` →
  `{correctIndex, explanation, …}`), locking the answer once checked, and
  keeping the final submit/score consistent with checked answers.
- Web: add a "check answer" step in `features/practice/practice-runner`; the
  review screen stays as it is.
- **Mock tests stay answer-then-review** (no per-question feedback).

## Language of practice sets

The UI language is mapped to the practice API's `language` field in one place:
`LanguageService.practiceLanguage()` (`src/app/core/i18n/language.service.ts`).
After `feature/bilingual-questions` is merged, update only that function (and
the `PracticeLanguage` type) to the new API.
