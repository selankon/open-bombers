import { Flex } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { RoutedTabs } from '~components/Layout/RoutedTabs'
import { ROUTES } from '~src/router/routes'

export const PomodoroLayout = () => {
  const { t } = useTranslation()
  return (
    <MainContainer>
      <PageHeader
        title={t('pomodoro.title', { defaultValue: 'Pomodoro' })}
        subtitle={t('pomodoro.subtitle', {
          defaultValue: 'Estudia en blocs amb pauses, i mira quant temps dediques a cada tema.',
        })}
      />
      <Flex mb={5} overflowX='auto'>
        <RoutedTabs
          id='pomodoro'
          tabs={[
            { path: ROUTES.POMODORO.TIMER, label: t('pomodoro.tab.timer', { defaultValue: 'Temporitzador' }) },
            { path: ROUTES.POMODORO.INFORMES, label: t('pomodoro.tab.informes', { defaultValue: 'Informes' }) },
            { path: ROUTES.POMODORO.AJUSTOS, label: t('pomodoro.tab.ajustos', { defaultValue: 'Ajustos' }) },
          ]}
        />
      </Flex>
      <Outlet />
    </MainContainer>
  )
}
