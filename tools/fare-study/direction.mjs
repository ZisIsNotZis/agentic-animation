import {createHash} from 'node:crypto';

// Pin the ordered take paths, roles and spoken words. Staging is independent.
export function verifyDirection(sheet,expected='d353ccd0eacce470c4441a6b07f25dddf1059926fd68a40899afec96d2caf377'){
  const rows=sheet.trimEnd().split(/\r?\n/).filter(line=>!line.startsWith('check: OK '));
  const digest=createHash('sha256').update(rows.join('\n')+'\n').digest('hex');
  if(digest!==expected)
    throw Error('The recording sheet changed. Review the line direction before synthesis.');
}
