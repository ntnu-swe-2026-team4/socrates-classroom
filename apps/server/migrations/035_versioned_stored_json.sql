
UPDATE reports SET teacher_report = json_object('v', 1, 'data', json(teacher_report))
WHERE teacher_report IS NOT NULL
  AND json_valid(teacher_report)
  AND json_type(teacher_report) = 'object'
  AND json_type(teacher_report, '$.v') IS NOT 'integer';

UPDATE reports SET student_reports = json_object('v', 1, 'data', json(
  '{' || COALESCE((
    SELECT group_concat(
      json_quote(e.key) || ':' || CASE
        WHEN e.value IS NULL THEN 'null'
        WHEN json_extract(e.value, '$.pseudonym') IS NULL THEN e.value
        ELSE json_set(e.value,
          '$.participantName', COALESCE(json_extract(e.value, '$.participantName'), json_extract(e.value, '$.pseudonym')),
          '$.indicators', COALESCE(json_extract(e.value, '$.indicators'), json('null')),
          '$.engagement', COALESCE(json_extract(e.value, '$.engagement'), json('null')),
          '$.positions', COALESCE(json_extract(e.value, '$.positions'), json('[]'))
        )
      END,
      ',')
    FROM json_each(student_reports) AS e
  ), '') || '}')
)
WHERE student_reports IS NOT NULL
  AND json_valid(student_reports)
  AND json_type(student_reports) = 'object'
  AND json_type(student_reports, '$.v') IS NOT 'integer';

UPDATE admin_actions SET before_json = json_object('v', 1, 'data', json(before_json))
WHERE before_json IS NOT NULL
  AND json_valid(before_json)
  AND json_type(before_json) = 'object'
  AND json_type(before_json, '$.v') IS NOT 'integer';

UPDATE admin_actions SET after_json = json_object('v', 1, 'data', json(after_json))
WHERE after_json IS NOT NULL
  AND json_valid(after_json)
  AND json_type(after_json) = 'object'
  AND json_type(after_json, '$.v') IS NOT 'integer';
