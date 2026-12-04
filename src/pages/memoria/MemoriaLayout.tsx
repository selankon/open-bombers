import { Box, Button, Flex, Icon } from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { matchPath, Outlet, useLocation } from 'react-router-dom'
import { MainContainer, PageHeader } from '~components/Layout/LayoutComponents'
import { RoutedTabs } from '~components/Layout/RoutedTabs'
import { imatgesDeCliche, sortCliches } from '~components/Memoria/cliches'
import { MemoriaExportJob, MemoriaExportMode, useExportMemoria } from '~components/Memoria/export/useExportMemoria'
import { Lector } from '~components/Memoria/Lector'
import { inFilter, SENSE_LLISTA, useLlistaFilter } from '~components/Memoria/Llistes'
import { useCliches, useMemoria } from '~components/Memoria/queries'
import { useDiccionari } from '~components/Memoria/useFrase'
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
  const isCliches = !!matchPath(ROUTES.MEMORIA.CLICHES, location.pathname)
  const full = isFitxer ? 'fitxer' : 'codi'
  const dic = useDiccionari(data, cliches)

  // The clichés of the list being looked at, as the PDF prints them
  const clichesJob = useMemo((): MemoriaExportJob | null => {
    if (!isCliches || !cliches) return null
    const items = sortCliches(cliches.cliches.filter((c) => inFilter(filter, c.llista_id))).map((c) => ({
      clau: c.clau,
      nota: c.nota,
      imatges: imatgesDeCliche(c, dic).map((i) => i.imatge),
    }))
    const tab = t('memoria.cliches_pdf_title', { defaultValue: 'Clichés' })
    const llista =
      filter === SENSE_LLISTA
        ? t('memoria.no_list', { defaultValue: 'Sense llista' })
        : cliches.llistes.find((l) => l.id === filter)?.nom
    return { full: 'cliches', items, title: llista ? `${tab}: ${llista}` : tab }
  }, [isCliches, cliches, filter, dic, t])

  const job: MemoriaExportJob | null = isCliches ? clichesJob : data ? { full, state: data } : null
  const canExport = !!job && (job.full !== 'cliches' || job.items.length > 0)
  const run = (mode: MemoriaExportMode) => job && exportPdf(job, mode)

  return (
    <MainContainer>
      <PageHeader
        title={t('memoria.title', { defaultValue: 'Memòria' })}
        subtitle={t('memoria.subtitle_cliches', {
          defaultValue: 'El codi fonètic, el fitxer mental dels números i els teus clichés, amb les teves imatges.',
        })}
        right={
          (isCodi || isFitxer || isCliches) && (
            <>
              <Button
                variant='outline'
                colorScheme='gray'
                bg='surface'
                leftIcon={<Icon as={icons.download} />}
                onClick={() => run('download')}
                isDisabled={!canExport || !!busy}
                isLoading={busy === 'download'}
              >
                {t('memoria.pdf_download', { defaultValue: 'Descarrega PDF' })}
              </Button>
              <Button
                leftIcon={<Icon as={icons.print} />}
                onClick={() => run('print')}
                isDisabled={!canExport || !!busy}
                isLoading={busy === 'print'}
              >
                {isCliches
                  ? t('memoria.print_cliches', { defaultValue: 'Imprimeix els clichés' })
                  : isCodi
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
