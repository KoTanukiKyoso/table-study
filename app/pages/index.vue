<template>
	<UContainer class="py-6 max-w-2xl">
		<div class="flex items-center justify-between mb-6">
			<h1 class="text-2xl font-bold text-gray-900 dark:text-white">CSVクイズ</h1>
			<div class="text-sm font-medium text-gray-500" v-if="ready">
				<UBadge color="primary" variant="subtle" size="lg">
					{{ currentIndex + 1 }} / {{ queue.length }}
				</UBadge>
			</div>
		</div>
		
		<UAlert v-if="error" color="error" icon="i-heroicons-exclamation-triangle" title="読み込みエラー" :description="error" class="mb-4"/>
		
		<div v-if="loading" class="space-y-3">
			<USkeleton class="h-32 w-full"/>
			<USkeleton class="h-14 w-full" v-for="i in 4" :key="i"/>
		</div>
		
		<div v-else-if="!ready">
			<UCard>
				<template #header>
					<h2 class="text-lg font-semibold">クイズを始めましょう</h2>
				</template>
				<div class="space-y-4">
					<!--					<p class="text-gray-600 dark:text-gray-400">-->
					<!--						public/data/questions.csv を読み込み、全ての列の組み合わせで出題します。-->
					<!--					</p>-->
<!--					<UAlert color="info" variant="soft" icon="i-heroicons-information-circle">-->
<!--						<template #description>-->
<!--							列は2列以上、行は1行以上必要です。-->
<!--						</template>-->
<!--					</UAlert>-->

					<div class="space-y-3">
						<label class="block text-sm font-medium text-gray-700 dark:text-gray-300">
							出題数を選択
						</label>
						<URadioGroup v-model="selectedQuestionCount" :items="questionCountOptions"/>
					</div>
					
					<div class="flex flex-col gap-3 pt-2">
						<UButton
								color="primary"
								size="lg"
								block
								icon="i-heroicons-play"
								@click="initAll"
						>
							開始
						</UButton>
						
						<template v-if="hasSavedWrong">
							<div class="relative my-4">
								<div class="absolute inset-0 flex items-center">
									<div class="w-full border-t border-gray-300 dark:border-gray-700"></div>
								</div>
								<div class="relative flex justify-center text-sm">
									<span class="px-2 bg-white dark:bg-gray-900 text-gray-500">または</span>
								</div>
							</div>
							<UButton
									color="warning"
									variant="soft"
									size="lg"
									block
									icon="i-heroicons-arrow-path"
									@click="startReviewFromSaved"
							>
								前回の不正解だけで開始
							</UButton>
						</template>
					</div>
				</div>
			</UCard>
		</div>
		
		<div v-else-if="finished">
			<UCard>
				<template #header>
					<div class="flex items-center gap-2">
						<UIcon name="i-heroicons-check-circle" class="text-2xl text-green-500"/>
						<h2 class="text-lg font-semibold">結果</h2>
					</div>
				</template>
				<div class="space-y-4">
					<div class="grid grid-cols-2 gap-4">
						<div class="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
							<div class="text-3xl font-bold text-green-600 dark:text-green-400">{{ correctCount }}</div>
							<div class="text-sm text-gray-600 dark:text-gray-400">正解</div>
						</div>
						<div class="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
							<div class="text-3xl font-bold text-red-600 dark:text-red-400">{{ wrongCount }}</div>
							<div class="text-sm text-gray-600 dark:text-gray-400">不正解</div>
						</div>
					</div>
					
					<div class="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
						<div class="text-sm text-gray-500">正答率</div>
						<div class="text-2xl font-bold text-primary">
							{{ totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0 }}%
						</div>
					</div>
					
					<div class="flex flex-col gap-2 pt-2">
						<UButton
								color="primary"
								size="lg"
								block
								icon="i-heroicons-arrow-path"
								@click="initAll"
						>
							もう一度 全問に挑戦
						</UButton>
						<UButton
								v-if="wrongCount > 0"
								color="warning"
								size="lg"
								block
								icon="i-heroicons-arrow-path"
								@click="startReview"
						>
							不正解のみで復習
						</UButton>
						<UButton
								v-if="wrongCount > 0"
								color="neutral"
								variant="soft"
								size="lg"
								block
								icon="i-heroicons-trash"
								@click="clearSavedWrong"
						>
							保存された不正解をクリア
						</UButton>
					</div>
				</div>
			</UCard>
		</div>
		
		<div v-else-if="currentQuestion">
			<UCard>
				<div class="space-y-5">
					<div class="flex items-center justify-between">
						<UBadge :color="mode === 'all' ? 'info' : 'warning'" variant="subtle">
							{{ modeLabel }}
						</UBadge>
						<div class="text-xs text-gray-500">
							問 {{ currentIndex + 1 }} / {{ queue.length }}
						</div>
					</div>
					
					<div class="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
						<p class="text-lg leading-relaxed text-gray-900 dark:text-white">
							{{ currentQuestion.prompt }}
						</p>
					</div>
					
					<div class="grid grid-cols-1 gap-3">
						<UButton
								v-for="choice in currentQuestion.choices"
								:key="choice"
								block
								size="xl"
								:color="buttonColor(choice)"
								:variant="buttonVariant(choice)"
								:disabled="answered && !isSelected(choice)"
								@click="onSelect(choice)"
								class="text-left justify-start min-h-[60px] whitespace-normal"
						>
							<span class="line-clamp-2">{{ choice }}</span>
						</UButton>
					</div>
					
					<div v-if="answered && isCorrect === false">
						<UAlert
								color="success"
								icon="i-heroicons-check-circle"
								title="正解"
						>
							<template #description>
								<span class="font-medium">{{ currentQuestion.correctAnswer }}</span>
							</template>
						</UAlert>
					</div>
					
					<div v-if="answered && isCorrect === true">
						<UAlert
								color="success"
								icon="i-heroicons-check-circle"
								title="正解です！"
								variant="soft"
						/>
					</div>
					
					<div class="flex gap-3 pt-2">
						<UButton
								color="primary"
								size="lg"
								:disabled="!answered"
								@click="nextQuestion"
								block
								icon="i-heroicons-arrow-right"
						>
							次へ
						</UButton>
						<UButton
								class="text-center"
								style="min-width: 100px;"
								color="neutral"
								variant="soft"
								size="lg"
								@click="skipQuestion"
								v-if="!answered"
								icon="i-heroicons-forward"
						>
							スキップ
						</UButton>
					</div>
				</div>
			</UCard>
		</div>
	</UContainer>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {buildQuestionPool, loadCsv, type Question} from '~/composables/useCsvQuiz'
import type {RadioGroupItem} from "#ui/components/RadioGroup.vue";

const loading = ref(false)
const error = ref<string | null>(null)

const originalQuestions = ref<Question[]>([])
const queue = ref<Question[]>([])
const currentIndex = ref(0)

const answered = ref(false)
const selected = ref<string | null>(null)
const isCorrect = ref<boolean | null>(null)

const mode = ref<'all' | 'review'>('all')
const selectedQuestionCount = ref(20)

const questionCountOptions = ref<RadioGroupItem[]>([
	{value: 10, label: '10問'},
	{value: 20, label: '20問'},
	{value: 30, label: '30問'},
	{value: 50, label: '50問'},
	{value: -1, label: 'すべて'}
])

const statusMap = reactive<Record<string, 'unanswered' | 'correct' | 'incorrect'>>({})
const wrongSet = reactive(new Set<string>())

const ready = computed(() => queue.value.length > 0)
const finished = computed(() => ready.value && currentIndex.value >= queue.value.length)

const currentQuestion = computed(() => {
	if (currentIndex.value < queue.value.length) {
		return queue.value[currentIndex.value]
	}
	return undefined
})

const totalCount = computed(() => queue.value.length)
const correctCount = computed(() => Object.values(statusMap).filter((s) => s === 'correct').length)
const wrongCount = computed(() => wrongSet.size)

const modeLabel = computed(() => (mode.value === 'all' ? '通常モード' : '復習モード'))

const hasSavedWrong = computed(() => {
	try {
		const saved = localStorage.getItem('csv-quiz-wrong-ids')
		if (!saved) return false
		const ids: string[] = JSON.parse(saved)
		return Array.isArray(ids) && ids.length > 0
	} catch {
		return false
	}
})

onMounted(async () => {
	// 初回は待機画面
})

async function initAll() {
	loading.value = true
	error.value = null
	try {
		const {headers, rows} = await loadCsv('/data/questions.csv')
		if (headers.length < 2) throw new Error('列が2つ以上必要です。')
		const pool = buildQuestionPool(headers, rows, 4)
		if (pool.length === 0) throw new Error('出題可能な問題がありません。CSVの内容を確認してください。')
		
		originalQuestions.value = pool
		
		// 問題数を選択に応じて制限
		const limit = selectedQuestionCount.value === -1 ? pool.length : Math.min(selectedQuestionCount.value, pool.length)
		queue.value = pool.slice(0, limit)
		
		currentIndex.value = 0
		resetSessionState()
		mode.value = 'all'
	} catch (e: any) {
		error.value = e?.message ?? String(e)
	} finally {
		loading.value = false
	}
}

function resetSessionState() {
	answered.value = false
	selected.value = null
	isCorrect.value = null
	// 既存の状態リセット
	for (const k of Object.keys(statusMap)) delete statusMap[k]
	wrongSet.clear()
}

function onSelect(choice: string) {
	if (answered.value || !currentQuestion.value) return
	selected.value = choice
	const q = currentQuestion.value
	const correct = choice === q.correctAnswer
	isCorrect.value = correct
	answered.value = true
	statusMap[q.id] = correct ? 'correct' : 'incorrect'
	if (!correct) {
		wrongSet.add(q.id)
		persistWrong()
	} else {
		// 正解の場合は1秒後に自動的に次の問題へ
		setTimeout(() => {
			nextQuestion()
		}, 1000)
	}
}

function isSelected(choice: string) {
	return selected.value === choice
}

function buttonColor(choice: string) {
	if (!answered.value || !currentQuestion.value) return 'neutral'
	if (choice === currentQuestion.value.correctAnswer) return 'success'
	if (choice === selected.value && isCorrect.value === false) return 'error'
	return 'neutral'
}

function buttonVariant(choice: string) {
	if (!answered.value || !currentQuestion.value) return 'solid'
	if (choice === currentQuestion.value.correctAnswer) return 'solid'
	if (choice === selected.value && isCorrect.value === false) return 'solid'
	return 'soft'
}

function nextQuestion() {
	if (!answered.value) return
	currentIndex.value += 1
	selected.value = null
	answered.value = false
	isCorrect.value = null
}

function skipQuestion() {
	currentIndex.value += 1
	selected.value = null
	answered.value = false
	isCorrect.value = null
}

function startReview() {
	// 現在の不正解のみで新しいキューを組む
	const set = new Set(wrongSet)
	queue.value = originalQuestions.value.filter((q) => set.has(q.id))
	currentIndex.value = 0
	// セッション状態を再初期化（wrongSet は保持しておく）
	answered.value = false
	selected.value = null
	isCorrect.value = null
	mode.value = 'review'
}

function startReviewFromSaved() {
	// 保存されている不正解IDのみで開始（CSV読み込み後に呼ぶ）
	initAll().then(() => {
		const saved = localStorage.getItem('csv-quiz-wrong-ids')
		if (!saved) return
		const ids: string[] = JSON.parse(saved)
		const set = new Set(ids)
		// wrongSet にも反映
		wrongSet.clear();
		ids.forEach((id) => wrongSet.add(id))
		const pool = originalQuestions.value.filter((q) => set.has(q.id))
		if (pool.length === 0) return
		queue.value = pool
		currentIndex.value = 0
		answered.value = false
		selected.value = null
		isCorrect.value = null
		mode.value = 'review'
	})
}

function clearSavedWrong() {
	localStorage.removeItem('csv-quiz-wrong-ids')
	wrongSet.clear()
}

function persistWrong() {
	try {
		localStorage.setItem('csv-quiz-wrong-ids', JSON.stringify(Array.from(wrongSet)))
	} catch {
	}
}
</script>

<style scoped>
button {
	touch-action: manipulation;
}
</style>
