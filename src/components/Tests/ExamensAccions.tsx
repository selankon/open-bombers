import { Button, Flex, Icon, Stack, Text, useDisclosure, useToast } from '@chakra-ui/react'
import { ChangeEvent, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '~components/Layout/ConfirmDialog'
import { BancError, ResumExamens } from '~src/services/tests/examens'
import { icons } from '~theme/icons'
import { useEsborraExamens, useImportaExamens } from './queries'

/**
 * Ajustos → Tests → «Exàmens anteriors»: import the file of past exam questions (made by
 * integracions/examenes-pasados/banc.mjs), map it to the syllabus or forget it. Importing on one device is enough:
 * the sync takes it to the others.
 */
export const ExamensAccions = ({ resum, onTemari }: { resum: ResumExamens | null; onTemari: () => void }) => {
  const { t } = useTranslation()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const confirm = useDisclosure()

  const importa = useImportaExamens({
    onSuccess: (r) =>
      toast({
        title: t('tests.examens.importat', { defaultValue: 'Preguntes importades' }),
        description: t('tests.examens.importat_desc', {
          defaultValue: '{{count}} preguntes per fer tests, de {{pestanyes}} blocs del temari.',
          count: r.preguntables,
          pestanyes: r.pestanyes,
        }),
        status: 'success',
        duration: 3000,
      }),
    onError: (e) =>
      toast({
        title: t('tests.examens.import_error', { defaultValue: 'No s’ha pogut importar el fitxer' }),
        description:
          e instanceof BancError
            ? t('tests.examens.import_error_format', {
                defaultValue:
                  'Aquest fitxer no és el de les preguntes d’exàmens. Tria l’examens.json que genera l’script d’integracions.',
              })
            : t('tests.examens.import_error_desc', {
                defaultValue: 'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure.',
              }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })

  const esborra = useEsborraExamens({
    onSuccess: () => {
      confirm.onClose()
      toast({
        title: t('tests.examens.esborrat', { defaultValue: 'Preguntes esborrades' }),
        status: 'success',
        duration: 3000,
      })
    },
    onError: () =>
      toast({
        title: t('tests.examens.esborra_error', { defaultValue: 'No s’han pogut esborrar les preguntes' }),
        description: t('tests.examens.esborra_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Torna-ho a provar.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) importa.mutate(await file.text())
  }

  return (
    <Stack spacing={3} mt={3} pl={12}>
      <Text fontSize='xs' color='textMuted'>
        {resum
          ? t('tests.examens.desc_importat', {
              defaultValue:
                'Importades el {{data}}. Només surten als tests les preguntes amb resposta, no anul·lades i del temari actual. Per actualitzar-les, torna a importar el fitxer.',
              data: new Date(resum.importat).toLocaleDateString('ca'),
            })
          : t('tests.examens.desc_buit', {
              defaultValue:
                'Importa l’examens.json que genera l’script d’integracions. N’hi ha prou de fer-ho en un dispositiu: la sincronització el porta als altres.',
            })}
      </Text>
      <Flex gap={2} wrap='wrap'>
        <Button
          size='sm'
          variant={resum ? 'outline' : 'solid'}
          colorScheme={resum ? 'gray' : 'primary'}
          leftIcon={<Icon as={icons.importa} />}
          onClick={() => fileRef.current?.click()}
          isLoading={importa.isPending}
        >
          {resum
            ? t('tests.examens.reimporta', { defaultValue: 'Torna a importar' })
            : t('tests.examens.importa', { defaultValue: 'Importa el fitxer' })}
        </Button>
        {resum && (
          <>
            <Button
              size='sm'
              variant='outline'
              colorScheme='gray'
              leftIcon={<Icon as={icons.temari} />}
              onClick={onTemari}
            >
              {t('tests.settings.temari', { defaultValue: 'Temari' })}
            </Button>
            <Button
              size='sm'
              variant='ghost'
              colorScheme='gray'
              leftIcon={<Icon as={icons.delete} />}
              onClick={confirm.onOpen}
            >
              {t('tests.examens.esborra', { defaultValue: 'Esborra' })}
            </Button>
          </>
        )}
        <input ref={fileRef} type='file' accept='.json,application/json' hidden onChange={onFile} />
      </Flex>
      <ConfirmDialog
        isOpen={confirm.isOpen}
        onClose={confirm.onClose}
        title={t('tests.examens.esborra_titol', { defaultValue: 'Vols esborrar les preguntes d’exàmens?' })}
        body={t('tests.examens.esborra_body', {
          defaultValue:
            'S’esborren d’aquest dispositiu i de tots els que sincronitzes. Els tests que ja has fet les conserven, i les pots tornar a importar quan vulguis.',
        })}
        confirmLabel={t('tests.examens.esborra', { defaultValue: 'Esborra' })}
        onConfirm={() => esborra.mutate()}
        isDestructive
        isLoading={esborra.isPending}
      />
    </Stack>
  )
}
