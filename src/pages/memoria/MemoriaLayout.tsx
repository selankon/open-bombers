import { Box, Button, Flex, Icon } from '@chakra-ui/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { matchPath, Outlet, useLocation } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { RoutedTabs } from '~components/Layout/RoutedTabs'
import { useExportMemoria } from '~components/Memoria/export/useExportMemoria'
import { Lector } from '~components/Memoria/Lector'
import { SENSE_LLISTA, useLlistaFilter } from '~components/Memoria/Llistes'
import { useCliches, useMemoria } from '~components/Memoria/queries'
import { ROUTES } from '~src/router/routes'
import { icons } from '~theme/icons'

export const MemoriaLayout = () => {
  const { t } = useTranslation()
  const location = useLocation()
  const { data } = useMemoria()
  const { data: cliches } = useCliches()
  const { exportPdf, busy } = useExportMemoria()
  const [text, setText] = useState('')
  // New clichés go to the list being looked at
  const [filter] = useLlistaFilter()
  const isFitxer = !!matchPath(ROUTES.MEMORIA.FITXER, location.pathname)
  const isCodi = !!matchPath(ROUTES.MEMORIA.CODI, location.pathname)
  const full = isFitxer ? 'fitxer' : 'codi'

  return (
    <MainContainer>
      <PageHeader
        title={t('memoria.title', { defaultValue: 'Memòria' })}
        subtitle={t('memoria.subtitle_cliches', {
          defaultValue: 'El codi fonètic, el fitxer mental dels números i els teus clichés, amb les teves imatges.',
        })}
        right={
          (isCodi || isFitxer) && (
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
                {isCodi
                  ? t('memoria.print_codi', { defaultValue: 'Imprimeix el codi' })
                  : t('memoria.print_fitxer', { defaultValue: 'Imprimeix el fitxer' })}
              </Button>
            </>
          )
        }
      />
      {/* Four tabs don't fit on a phone: they scroll sideways */}
      <Box mb={5} overflowX='auto' mx={-4} px={4} pb={1}>
        <RoutedTabs
          id='memoria'
          tabs={[
            { path: ROUTES.MEMORIA.CODI, label: t('memoria.tab_codi', { defaultValue: 'Codi fonètic' }) },
            { path: ROUTES.MEMORIA.FITXER, label: t('memoria.tab_fitxer', { defaultValue: 'Fitxer mental' }) },
            {
              path: ROUTES.MEMORIA.CLICHES,
              label: t('memoria.tab_cliches_merged', { defaultValue: 'Clichés i llistes' }),
            },
          ]}
        />
      </Box>
      {/* The reader stays on top of every tab: it uses the code, the mental file and the clichés */}
      {data && (
        <Box mb={8}>
          <Lector
            text={text}
            onChange={setText}
            memoria={data}
            cliches={cliches}
            llista={filter && filter !== SENSE_LLISTA ? filter : null}
          />
        </Box>
      )}
      <Outlet />
    </MainContainer>
  )
}
