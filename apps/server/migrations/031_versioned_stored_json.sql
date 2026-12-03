-- Versioned stored-JSON envelopes (#637): wrap every non-null JSON column in
-- `{ "v": 1, "data": <original> }` so readers can upcast historical shapes
-- by version and reject unknown future versions. Legacy student_reports
-- entries are upcast to the strict v1 entry shape in the same pass
-- (participantName falls back to the pseudonym; judgments absent because
-- their generation failed become null; positions default to []). Idempotent:
-- only rows whose top-level `$.v` is not an integer are wrapped.

UPDATE reports SET teacher_report = json_object('v', 1, 'data', json(teacher_report))
WHERE teacher_report IS NOT NULL
  AND json_valid(teacher_report)
  AND json_type(teacher_report, '$.v') IS NOT 'integer';

UPDATE reports SET student_reports = json_object('v', 1, 'data', json(
  '{' || COALESCE((
    SELECT group_concat(
      json_quote(e.key) || ':' || json_set(e.value,
        '$.participantName', COALESCE(json_extract(e.value, '$.participantName'), json_extract(e.value, '$.pseudonym')),
        '$.indicators', COALESCE(json_extract(e.value, '$.indicators'), json('null')),
        '$.engagement', COALESCE(json_extract(e.value, '$.engagement'), json('null')),
        '$.positions', COALESCE(json_extract(e.value, '$.positions'), json('[]'))
      ),
      ',')
    FROM json_each(student_reports) AS e
  ), '') || '}')
)
WHERE student_reports IS NOT NULL
  AND json_valid(student_reports)
  AND json_type(student_reports, '$.v') IS NOT 'integer';

UPDATE activity_live_progress SET flags = json_object('v', 1, 'data', json(flags))
WHERE json_valid(flags)
  AND json_type(flags, '$.v') IS NOT 'integer';

UPDATE admin_actions SET before_json = json_object('v', 1, 'data', json(before_json))
WHERE before_json IS NOT NULL
  AND json_valid(before_json)
  AND json_type(before_json, '$.v') IS NOT 'integer';

UPDATE admin_actions SET after_json = json_object('v', 1, 'data', json(after_json))
WHERE after_json IS NOT NULL
  AND json_valid(after_json)
  AND json_type(after_json, '$.v') IS NOT 'integer';
