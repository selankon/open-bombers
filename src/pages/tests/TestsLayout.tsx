import { Flex } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { RoutedTabs } from '~components/Layout/RoutedTabs'
import { ROUTES } from '~src/router/routes'

export const TestsLayout = () => {
  const { t } = useTranslation()
  return (
    <MainContainer>
      <PageHeader
        title={t('tests.title', { defaultValue: 'Tests' })}
        subtitle={t('tests.subtitle', {
          defaultValue: 'Respon preguntes de tots els teus proveïdors i mira com vas a cada tema.',
        })}
      />
      <Flex mb={5} overflowX='auto'>
        <RoutedTabs
          id='tests'
          tabs={[
            { path: ROUTES.TESTS.NOU, label: t('tests.tab.nou', { defaultValue: 'Nou test' }) },
            { path: ROUTES.TESTS.REPAS, label: t('tests.tab.repas', { defaultValue: 'Errors i desades' }) },
            {
              path: ROUTES.TESTS.ESTADISTIQUES,
              label: t('tests.tab.estadistiques', { defaultValue: 'Estadístiques' }),
            },
            { path: ROUTES.TESTS.PREGUNTES, label: t('tests.tab.preguntes', { defaultValue: 'Les meves preguntes' }) },
          ]}
        />
      </Flex>
      <Outlet />
    </MainContainer>
  )
}
