import { BACKUP_CODE_PREFIX } from '~utils/constants'
import { decodeText, encodeText } from '~utils/codec'
import { BackupFile } from './types'

/**
 * Backup → compact text code to paste on another device.
 * The PDF annotations, the memory techniques (with the clichés), the own resources and the profile (with its
 * picture) and the pomodoro history are left out: their pictures and files can make the code huge.
 * Without the fields, importing the code keeps the ones of the other device (see api.backup.import).
 */
export const backupToCode = async ({
  anotacions: _anotacions,
  memoria: _memoria,
  llistes: _llistes,
  cliches: _cliches,
  recursos: _recursos,
  recursos_fitxers: _recursos_fitxers,
  perfil: _perfil,
  pomodoros: _pomodoros,
  ...file
}: BackupFile) => BACKUP_CODE_PREFIX + (await encodeText(JSON.stringify(file)))

/**
 * Parses a transfer code or a raw JSON backup
 */
export const parseBackupText = async (text: string): Promise<BackupFile> => {
  const trimmed = text.trim()
  if (trimmed.startsWith(BACKUP_CODE_PREFIX)) {
    return JSON.parse(await decodeText(trimmed.slice(BACKUP_CODE_PREFIX.length)))
  }
  return JSON.parse(trimmed)
}
