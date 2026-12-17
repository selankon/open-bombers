import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  Heading,
  HStack,
  Icon,
  NumberDecrementStepper,
  NumberIncrementStepper,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  Select,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Stack,
  Switch,
  Text,
  useToast,
} from '@chakra-ui/react'
import { ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '~components/Layout/LayoutComponents'
import { icons } from '~theme/icons'
import { POMODORO } from '~utils/constants'
import { FASE_ICONS, useFaseName } from './fases'
import { usePomodoro } from './PomodoroContext'
import { useSavePomodoroConfig } from './queries'
import { playSound, unlockAudio } from './sounds'
import { FASES, PomodoroConfig, So, SONS } from './types'

/**
 * Settings of the timer: lengths, autostart, alarm, notifications and colors
 */
export const SettingsView = () => {
  const { t } = useTranslation()
  const toast = useToast()
  const { config } = usePomodoro()
  const faseName = useFaseName()
  const save = useSavePomodoroConfig({
    onError: () =>
      toast({
        id: 'pomodoro-config-error',
        title: t('pomodoro.config_error', { defaultValue: 'No s’ha pogut desar l’ajust' }),
        description: t('pomodoro.config_error_desc', {
          defaultValue: 'Ho sentim, alguna cosa ha fallat. Potser el dispositiu no té prou espai lliure.',
        }),
        status: 'error',
        duration: 5000,
        isClosable: true,
      }),
  })
  const set = (changes: Partial<PomodoroConfig>) => save.mutate(changes)
  const [permis, setPermis] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  )

  const soName: Record<So, string> = {
    campana: t('pomodoro.so.campana', { defaultValue: 'Campana' }),
    xilofon: t('pomodoro.so.xilofon', { defaultValue: 'Xilòfon' }),
    digital: t('pomodoro.so.digital', { defaultValue: 'Rellotge digital' }),
    gong: t('pomodoro.so.gong', { defaultValue: 'Gong' }),
    ocell: t('pomodoro.so.ocell', { defaultValue: 'Ocell' }),
  }

  const toggleNotifications = async (on: boolean) => {
    if (!on) return set({ notificacions: false })
    if (typeof Notification === 'undefined') return
    const result =
      Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    setPermis(result)
    set({ notificacions: result === 'granted' })
  }

  const test = () => {
    unlockAudio()
    playSound(config.so, config.volum, 1)
  }

  return (
    <Grid
      templateColumns={{ base: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }}
      gap={{ base: 4, md: 6 }}
      alignItems='start'
    >
      <Stack spacing={{ base: 4, md: 6 }}>
        <Section title={t('pomodoro.settings.temps', { defaultValue: 'Temps' })}>
          <Stack spacing={4}>
            <MinutesField
              label={faseName('pomodoro')}
              value={config.pomodoro_min}
              onChange={(v) => set({ pomodoro_min: v })}
            />
            <MinutesField label={faseName('curt')} value={config.curt_min} onChange={(v) => set({ curt_min: v })} />
            <MinutesField label={faseName('llarg')} value={config.llarg_min} onChange={(v) => set({ llarg_min: v })} />
            <NumberField
              label={t('pomodoro.settings.cada', { defaultValue: 'Pomodoros fins a la pausa llarga' })}
              value={config.llarga_cada}
              min={POMODORO.CADA_MIN}
              max={POMODORO.CADA_MAX}
              onChange={(v) => set({ llarga_cada: v })}
            />
            <NumberField
              label={t('pomodoro.settings.objectiu', { defaultValue: 'Objectiu de pomodoros al dia' })}
              value={config.objectiu_diari}
              min={1}
              max={POMODORO.OBJECTIU_MAX}
              onChange={(v) => set({ objectiu_diari: v })}
            />
          </Stack>
        </Section>

        <Section title={t('pomodoro.settings.auto', { defaultValue: 'Inici automàtic' })}>
          <Stack spacing={4}>
            <SwitchField
              label={t('pomodoro.settings.auto_pauses2', { defaultValue: 'Després d’un pomodoro, comença la pausa' })}
              help={t('pomodoro.settings.auto_pauses_help', {
                defaultValue: 'En acabar un pomodoro, la pausa comença sense esperar-te.',
              })}
              isChecked={config.auto_pauses}
              onChange={(v) => set({ auto_pauses: v })}
            />
            <SwitchField
              label={t('pomodoro.settings.auto_pomodoros2', {
                defaultValue: 'Després d’una pausa curta, comença el pomodoro',
              })}
              help={t('pomodoro.settings.auto_pomodoros_help2', {
                defaultValue: 'En acabar una pausa curta, el pomodoro següent comença sense esperar-te.',
              })}
              isChecked={config.auto_pomodoros}
              onChange={(v) => set({ auto_pomodoros: v })}
            />
            <SwitchField
              label={t('pomodoro.settings.auto_pomodoros_llarga', {
                defaultValue: 'Després d’una pausa llarga, comença el pomodoro',
              })}
              help={t('pomodoro.settings.auto_pomodoros_llarga_help', {
                defaultValue: 'En acabar la pausa llarga, el cicle nou comença sense esperar-te.',
              })}
              isChecked={config.auto_pomodoros_llarga}
              onChange={(v) => set({ auto_pomodoros_llarga: v })}
            />
          </Stack>
        </Section>
      </Stack>

      <Stack spacing={{ base: 4, md: 6 }}>
        <Section title={t('pomodoro.settings.alarma', { defaultValue: 'Alarma' })}>
          <Stack spacing={4}>
            <SwitchField
              label={t('pomodoro.settings.alarma_on', { defaultValue: 'Fes sonar una alarma en acabar cada període' })}
              isChecked={config.alarma}
              onChange={(v) => set({ alarma: v })}
            />
            <FormControl isDisabled={!config.alarma}>
              <FormLabel fontSize='sm'>{t('pomodoro.settings.so', { defaultValue: 'So' })}</FormLabel>
              <HStack>
                <Select
                  value={config.so}
                  onChange={(e) => set({ so: e.target.value as So })}
                  bg='surface'
                  size='sm'
                  borderRadius='md'
                >
                  {SONS.map((s) => (
                    <option key={s} value={s}>
                      {soName[s]}
                    </option>
                  ))}
                </Select>
                <Button
                  variant='outline'
                  colorScheme='gray'
                  leftIcon={<Icon as={icons.sound} />}
                  onClick={test}
                  isDisabled={!config.alarma}
                  flexShrink={0}
                >
                  {t('pomodoro.settings.prova', { defaultValue: 'Prova' })}
                </Button>
              </HStack>
            </FormControl>
            <FormControl isDisabled={!config.alarma}>
              <FormLabel fontSize='sm'>
                {t('pomodoro.settings.volum', { defaultValue: 'Volum: {{v}} %', v: config.volum })}
              </FormLabel>
              <Slider
                value={config.volum}
                min={0}
                max={100}
                step={5}
                onChange={(v) => set({ volum: v })}
                onChangeEnd={() => config.alarma && test()}
                aria-label={t('pomodoro.settings.volum_label', { defaultValue: 'Volum de l’alarma' })}
              >
                <SliderTrack bg='pomodoro.track'>
                  <SliderFilledTrack bg='accent' />
                </SliderTrack>
                <SliderThumb />
              </Slider>
            </FormControl>
            <FormControl isDisabled={!config.alarma}>
              <FormLabel fontSize='sm'>{t('pomodoro.settings.repeticions', { defaultValue: 'Repeticions' })}</FormLabel>
              <Select
                value={config.repeticions}
                onChange={(e) => set({ repeticions: Number(e.target.value) })}
                bg='surface'
                size='sm'
                borderRadius='md'
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {t('pomodoro.settings.vegades', { defaultValue: '{{count}} vegades', count: n })}
                  </option>
                ))}
              </Select>
            </FormControl>
            <SwitchField
              label={t('pomodoro.settings.notificacions', { defaultValue: 'Avisa’m amb una notificació' })}
              help={
                permis === 'denied'
                  ? t('pomodoro.settings.notif_denied', {
                      defaultValue:
                        'El navegador té les notificacions bloquejades per a aquesta app. Pots activar-les als permisos del lloc.',
                    })
                  : permis === 'unsupported'
                    ? t('pomodoro.settings.notif_unsupported', {
                        defaultValue: 'Aquest navegador no permet notificacions.',
                      })
                    : t('pomodoro.settings.notif_help', {
                        defaultValue: 'Quan l’app és en segon pla, a més de l’alarma.',
                      })
              }
              isChecked={config.notificacions && permis === 'granted'}
              isDisabled={permis === 'denied' || permis === 'unsupported'}
              onChange={(v) => void toggleNotifications(v)}
            />
          </Stack>
        </Section>

        <Section title={t('pomodoro.settings.aspecte', { defaultValue: 'Colors' })}>
          <SwitchField
            label={t('pomodoro.settings.colors', {
              defaultValue: 'Canvia els colors de l’app mentre el temporitzador va',
            })}
            help={t('pomodoro.settings.colors_help', {
              defaultValue:
                'Cada període té els seus colors, a part de la paleta que triïs a Ajustos. En pausa, l’app es torna ambre perquè te n’adonis.',
            })}
            isChecked={config.colors}
            onChange={(v) => set({ colors: v })}
          />
          <HStack spacing={3} mt={4} wrap='wrap'>
            {FASES.map((f) => (
              <HStack
                key={f}
                spacing={2}
                px={3}
                py={1.5}
                borderRadius='full'
                bg={`fase.${f}.bg`}
                color={`fase.${f}`}
                fontSize='sm'
                fontWeight={600}
                opacity={config.colors ? 1 : 0.5}
              >
                <Icon as={FASE_ICONS[f]} boxSize={4} />
                <Text>{faseName(f)}</Text>
              </HStack>
            ))}
            <HStack
              spacing={2}
              px={3}
              py={1.5}
              borderRadius='full'
              bg='fase.pausa.bg'
              color='fase.pausa'
              fontSize='sm'
              fontWeight={600}
              opacity={config.colors ? 1 : 0.5}
            >
              <Icon as={icons.pause} boxSize={4} />
              <Text>{t('pomodoro.settings.pausa', { defaultValue: 'En pausa' })}</Text>
            </HStack>
          </HStack>
        </Section>
      </Stack>
    </Grid>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card p={{ base: 4, md: 5 }}>
    <Heading size='sm' mb={4}>
      {title}
    </Heading>
    {children}
  </Card>
)

const SwitchField = ({
  label,
  help,
  isChecked,
  isDisabled,
  onChange,
}: {
  label: string
  help?: string
  isChecked: boolean
  isDisabled?: boolean
  onChange: (v: boolean) => void
}) => (
  <FormControl as={Flex} justify='space-between' align='flex-start' gap={4} isDisabled={isDisabled}>
    <Box>
      <FormLabel fontSize='sm' mb={help ? 0.5 : 0}>
        {label}
      </FormLabel>
      {help && (
        <Text fontSize='xs' color='textMuted'>
          {help}
        </Text>
      )}
    </Box>
    <Switch colorScheme='primary' isChecked={isChecked} onChange={(e) => onChange(e.target.checked)} mt={0.5} />
  </FormControl>
)

const NumberField = ({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  suffix?: string
  onChange: (v: number) => void
}) => {
  // The typed text, so an empty or half-typed field doesn't jump back while writing
  const [text, setText] = useState<string | null>(null)
  return (
    <FormControl as={Flex} justify='space-between' align='center' gap={4}>
      <FormLabel fontSize='sm' mb={0}>
        {label}
      </FormLabel>
      <HStack spacing={2} flexShrink={0}>
        <NumberInput
          value={text ?? value}
          min={min}
          max={max}
          size='sm'
          w='88px'
          onChange={(s, n) => {
            setText(s)
            if (Number.isFinite(n) && n >= min && n <= max) onChange(n)
          }}
          onBlur={() => setText(null)}
          clampValueOnBlur
        >
          <NumberInputField bg='surface' borderRadius='md' sx={{ fontVariantNumeric: 'tabular-nums' }} />
          <NumberInputStepper>
            <NumberIncrementStepper />
            <NumberDecrementStepper />
          </NumberInputStepper>
        </NumberInput>
        <Text fontSize='sm' color='textMuted' w='28px'>
          {suffix}
        </Text>
      </HStack>
    </FormControl>
  )
}

const MinutesField = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => {
  const { t } = useTranslation()
  return (
    <NumberField
      label={label}
      value={value}
      min={POMODORO.DURADA_MIN}
      max={POMODORO.DURADA_MAX}
      suffix={t('pomodoro.settings.min', { defaultValue: 'min' })}
      onChange={onChange}
    />
  )
}
