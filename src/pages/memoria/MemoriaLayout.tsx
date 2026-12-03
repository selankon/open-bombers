import { Box, Button, Flex, Icon } from '@chakra-ui/react'
import { useTranslation } from 'react-i18next'
import { matchPath, Outlet, useLocation } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { RoutedTabs } from '~components/Layout/RoutedTabs'
import { useExportMemoria } from '~components/Memoria/export/useExportMemoria'
import { Lector } from '~components/Memoria/Lector'
import { useMemoria } from '~components/Memoria/queries'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'

export const MemoriaLayout = () => {
  const { t } = useTranslation()
  const location = useLocation()
  const { data } = useMemoria()
  const { exportPdf, busy } = useExportMemoria()
  const full = matchPath(ROUTES.MEMORIA.FITXER, location.pathname) ? 'fitxer' : 'codi'

  return (
    <MainContainer>
      <PageHeader
        title={t('memoria.title', { defaultValue: 'Memòria' })}
        subtitle={t('memoria.subtitle', {
          defaultValue: 'El teu codi fonètic i el fitxer mental dels números, amb les teves imatges.',
        })}
        right={
          <>
            <Button
              variant='outline'
              colorScheme='gray'
              bg='surface'
              leftIcon={<Icon as={icons.download} />}
              onClick={() => data && exportPdf(full, 'download', data)}
              isDisabled={!data || !!busy}
              isLoading={busy === 'download'}
            >
              {t('memoria.pdf_download', { defaultValue: 'Descarrega PDF' })}
            </Button>
            <Button
              leftIcon={<Icon as={icons.print} />}
              onClick={() => data && exportPdf(full, 'print', data)}
              isDisabled={!data || !!busy}
              isLoading={busy === 'print'}
            >
              {full === 'codi'
                ? t('memoria.print_codi', { defaultValue: 'Imprimeix el codi' })
                : t('memoria.print_fitxer', { defaultValue: 'Imprimeix el fitxer' })}
            </Button>
          </>
        }
      />
      <Flex mb={5}>
        <RoutedTabs
          id='memoria'
          tabs={[
            { path: ROUTES.MEMORIA.CODI, label: t('memoria.tab_codi', { defaultValue: 'Codi fonètic' }) },
            { path: ROUTES.MEMORIA.FITXER, label: t('memoria.tab_fitxer', { defaultValue: 'Fitxer mental' }) },
          ]}
        />
      </Flex>
      {/* The reader stays on top of both tabs: it uses the code and the mental file */}
      {data && (
        <Box mb={8}>
          <Lector data={data} />
        </Box>
      )}
      <Outlet />
    </MainContainer>
  )
}
