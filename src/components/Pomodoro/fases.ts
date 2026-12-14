import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { IconType } from 'react-icons'
import { icons } from '~theme/icons'
import { Fase } from './types'

export const FASE_ICONS: Record<Fase, IconType> = {
  pomodoro: icons.pomodoro,
  curt: icons.pausaCurta,
  llarg: icons.pausaLlarga,
}

/** Name of each period */
export const useFaseName = () => {
  const { t } = useTranslation()
  return useCallback(
    (f: Fase) =>
      f === 'pomodoro'
        ? t('pomodoro.fase.pomodoro', { defaultValue: 'Pomodoro' })
        : f === 'curt'
          ? t('pomodoro.fase.curt', { defaultValue: 'Pausa curta' })
          : t('pomodoro.fase.llarg', { defaultValue: 'Pausa llarga' }),
    [t]
  )
}

/** Time as "1 h 25 min" or "25 min" (seconds in, rounded to minutes) */
export const useFormatDurada = () => {
  const { t } = useTranslation()
  return useCallback(
    (segons: number) => {
      if (segons > 0 && segons < 30) return t('pomodoro.durada.menys_min', { defaultValue: '< 1 min' })
      const min = Math.round(segons / 60)
      const h = Math.floor(min / 60)
      const m = min % 60
      if (!h) return t('pomodoro.durada.min', { defaultValue: '{{m}} min', m })
      if (!m) return t('pomodoro.durada.h', { defaultValue: '{{h}} h', h })
      return t('pomodoro.durada.h_min', { defaultValue: '{{h}} h {{m}} min', h, m })
    },
    [t]
  )
}
