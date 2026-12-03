# CareerPath AI — Phase 6: Pre/Post Performance Comparison & Skill-Gap Analysis

## 1. Six-Skill Domain Boundary

All Pre/Post comparisons, student skill proficiency derivations, and career skill-gap calculations are strictly bounded to the six approved skills defined in `public.skills`:

1. **Python** (`PYTHON`)
2. **OOPs** (`OOPS`)
3. **Data Structures** (`DSA`)
4. **Algorithms** (`ALGO`)
5. **SQL** (`SQL`)
6. **Web Development** (`WEB_DEV`)

Unsupported subjects or foreign skill identifiers are rejected at the service and database foreign-key levels (`career_skill_requirements.skill_id REFERENCES public.skills(id)`).

---

## 2. Pre/Post Assessment Comparison & Eligibility

### Eligibility Requirements
A Pre/Post comparison is generated **only** when:
- Both attempts belong to the **same authenticated student** (`pre.student_id === post.student_id`).
- Both attempts are **finalized** (`status IN ('submitted', 'expired')`, `finalized_at IS NOT NULL`, `percentage IS NOT NULL`). In-progress attempts are never compared.
- Assessment types are strictly **`pre`** vs. **`post`**. Practice attempts are never paired as formal Pre/Post cycles.
- An **explicit pairing relationship** exists between the assessments (`post.paired_pre_assessment_id === pre.assessment_id` OR matching non-empty `learning_cycle_key`). Arbitrary or unrelated attempts are never auto-paired.

### Comparability Status (`equivalent` | `warning` | `ineligible`)
The comparison service evaluates 7 comparability dimensions:
1. Same-student & finalized status verification (blocking if violated).
2. Strict `pre` vs. `post` type check & explicit pairing method (blocking if `none`).
3. Six-skill coverage with 8–10 questions per skill on both attempts (blocking if violated).
4. Per-skill question count parity (warning if counts differ within 8–10, e.g., 8 vs 10).
5. Normalized percentage comparison when maximum marks differ (warning if total marks differ).
6. Duration parity & chronological ordering (warning if durations differ by > 15 mins or post started earlier).
7. Topic breadth difference & expired timeout auto-submission (warning if topic coverage diverges substantially or either attempt timed out).

### Percentage-Point (`pp`) Improvement Formula
$$\text{Improvement (pp)} = \text{Post Percentage} - \text{Pre Percentage}$$

- Deltas are reported strictly in **percentage points (`pp`)**, never inflated as relative percentage change (e.g., `40%` → `60%` = `+20.00 pp`, not `+50%`).
- Each skill is classified as:
  - `improved` (`improvement_pp > 0.01`)
  - `unchanged` (`-0.01 <= improvement_pp <= 0.01`)
  - `declined` (`improvement_pp < -0.01`)
  - `missing_score` (when either attempt has `total_marks <= 0` or `percentage === null`, preventing division by zero).

---

## 3. Current Student Proficiency & Skill-Gap Analysis

### Derived Student Proficiency (`0–100` Scale)
When a student has **0 finalized attempts**, each skill reports `current_proficiency: null` and `status: 'insufficient_evidence'` ("Not enough assessment data"). Zero completed attempts is **never** displayed as `0%`.

When finalized attempts exist, proficiency for each skill is calculated from `assessment_attempts.skill_results` ordered newest to oldest (`ageIndex = 0, 1, 2...`):

- **Assessment-Type Weights**:
  - `post`: `1.20`
  - `pre`: `1.00`
  - `practice`: `0.50`
- **Recency Decay**: `0.85 ^ ageIndex`
- **Formula**:
  $$\text{Current Proficiency} = \frac{\sum_{i} (\text{score}_i \times w_{\text{type}, i} \times 0.85^i)}{\sum_{i} (w_{\text{type}, i} \times 0.85^i)}$$

Every response explicitly surfaces `evidence_attempts_count`, `evidence_questions_answered`, and attempt-type counts (`pre_attempts`, `post_attempts`, `practice_attempts`).

### Career Skill-Gap Formula & Status Tiers
For a selected active career profile and approved skill:
$$\text{Skill Gap} = \max(0,\ \text{Target Proficiency} - \text{Current Proficiency})$$

- `meets_or_exceeds`: `gap === 0` (`current >= target`)
- `small_gap`: `0 < gap <= 10`
- `moderate_gap`: `10 < gap <= 25`
- `large_gap`: `gap > 25`
- `insufficient_evidence`: student has no evaluated score for the skill (`gap: null`)
- `missing_requirement`: career profile has no configured target for the skill (`gap: null`)

### Career Reference Profile Provenance & Scope Boundary
Default seeded profiles (`Backend Software Engineer`, `Full-Stack Web Developer`, `Data & SQL Systems Engineer`, `Core Software Engineer`) are **curated project reference profiles** maintained by institutional administrators in `career_profiles` and `career_skill_requirements`. They are **not** external industry-validated standards or machine-learning employability predictions, and outputs never declare a student "qualified" or "unqualified".
