# Prompt context system — implementation status

All 20 items from the original prompt-context backlog have been implemented in the active application branch, with scope refinements and limitations noted below.

## Implemented

1. **Reusable profiles:** Save, apply, rename, and delete custom prompt context profiles. Built-in profiles remain protected.
2. **Built-in starting profiles:** Strict Natural History, Fantasy Bestiary, Evolution-Focused, and Artistic Interpretation.
3. **Custom profiles:** Save named configurations from current prompt settings; rename and delete them.
4. **Species-specific overrides:** Each species can override shared prompt-type settings independently.
5. **Copy settings:** Copy context configurations between prompt types or from another species.
6. **Batch application:** Preview species names, block unknown names, then apply overrides to the validated list.
7. **Exact prompt preview:** Preview generator prompt text and structured context before invoking a generator.
8. **Individual reset:** Reset one aspect or restore a prompt type's recommended defaults.
9. **Exclusion report:** See ignored aspects and included / ignored context totals.
10. **Source priority:** Choose target-species precedence, Appearance-as-anatomy-authority, or most-specific-source guidance.
11. **Data quality warnings:** Missing required data, missing explicit values, differing kin Appearance descriptions, and unreviewed / older-than-180-day source data are surfaced. Users can mark source data reviewed.
12. **Generation history:** Appearance, Species Bio, Artwork, Danger Rank, and Defense suggestions retain exact prompts, outputs, selected context, and settings.
13. **Version comparison / restore:** Saved outputs support line-based diffs and can be restored with their context settings to the appropriate editor or result panel.
14. **Broader AI coverage:** Context selection covers the five species writing / artwork prompt types plus Species Analysis (including rank, defense, and compact species-field suggestions).
15. **Species titles:** Optional species-level epithets are stored separately from specimen-earned titles and can be selected as prompt context.
16. **Proficiency source selection:** Choose inherited-plus-direct grants or direct species proficiency grants only.
17. **Custom aspects and aliases:** Add user-defined context aspects, species-specific values, and alternate names for legacy custom-value keys.
18. **Task presets:** Anatomy Only, Habitat Study, Combat Silhouette, and Field-Guide Plate.
19. **Batch preview:** Batch operations validate all species names before enabling Apply.
20. **Separate preset export / import:** Export or download a standalone JSON profile package, or import it independently of a full workspace backup.

## Scope notes and limitations

- Automatic contradiction detection is intentionally conservative. The application detects divergent Appearance text among evolutionary kin and provides source-priority guidance; it does not claim to semantically prove every conflict in arbitrary free-form fields.
- Freshness is a user-controlled source-review date with a 180-day warning threshold, not automatic per-field provenance or a claim that information is objectively stale.
- Custom aliases resolve alternate keys in species custom prompt-context values. They do not automatically map every arbitrary alias onto unrelated native creature fields.
- Analysis context controls which existing target-species facts are sent to rank and defense estimation. The generator still returns its required output (rank or the 14 defense values), even when those output fields are not supplied as existing context.
- Built-in task presets are type-specific; the profile selector offers presets compatible with the currently open prompt.

## Data and safety guarantees

- Danger Rank, Evolution Tier, and Rarity remain distinct.
- Appearance is a factual anatomy reference; game progression and power do not alter its physical description.
- Excluded aspects are omitted from the structured target context rather than merely labelled as ignored.
- Prompt settings, species overrides, custom aspects, histories, and profiles are included in workspace persistence / backups. Standalone profile export is separate.
