'use client';

import * as React from 'react';
import { LinkIcon, UploadIcon } from 'lucide-react';
import { FormError, SubmitButton } from '@/components/form/form-parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { ACCEPTED_EXTENSIONS, fileProblem, type Material } from '@/lib/materials';
import { LessonSelect, StudentSelect } from './material-fields';
import { materialErrorMessage, useCreateMaterial, type NewMaterial } from './queries';

const MAX_TITLE_LENGTH = 200;
const MAX_URL_LENGTH = 2000;

const KINDS = {
  file: {
    trigger: 'Enviar arquivo',
    icon: UploadIcon,
    description: 'PDF, imagem, áudio, DOCX ou PPTX de até 20 MB.',
    submit: 'Enviar arquivo',
  },
  link: {
    trigger: 'Adicionar link',
    icon: LinkIcon,
    description: 'Um endereço que começa com https://.',
    submit: 'Salvar link',
  },
};

type AddMaterialProps = { kind: Material['kind']; timeZone: string; studentId?: string };

export function AddMaterialSheet(props: AddMaterialProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const { trigger, icon: Icon, description } = KINDS[props.kind];
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant={props.kind === 'file' ? 'default' : 'outline'} size="sm">
          <Icon aria-hidden="true" />
          {trigger}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-none sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{trigger}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <MaterialForm {...props} onCreated={() => setIsOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

/** What the teacher has filled in, and the request it makes once it is complete. */
function useMaterialDraft({ kind, studentId: fixedStudentId }: AddMaterialProps) {
  const [title, setTitle] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [file, setFile] = React.useState<File>();
  const [chosenStudentId, setStudentId] = React.useState('');
  const [lessonId, setLessonId] = React.useState('');
  const studentId = fixedStudentId ?? chosenStudentId;
  const problem = file ? fileProblem(file) : null;
  const chooseFile = (chosen?: File) => {
    setFile(chosen);
    if (chosen && !title) setTitle(chosen.name.replace(/\.[^.]+$/, ''));
  };
  const chooseStudent = (id: string) => {
    setStudentId(id);
    setLessonId('');
  };
  const request = (): NewMaterial | null => {
    const shared = { title: title.trim(), studentId: studentId || undefined };
    const base = { ...shared, lessonId: lessonId || undefined };
    if (!base.title) return null;
    if (kind === 'link') return url ? { ...base, kind, url } : null;
    return file && !problem ? { ...base, kind, file } : null;
  };
  return {
    ...{ title, setTitle, url, setUrl, chooseFile, problem },
    ...{ studentId, chooseStudent, lessonId, setLessonId, request },
  };
}

type Draft = ReturnType<typeof useMaterialDraft>;

function MaterialForm(props: AddMaterialProps & { onCreated: () => void }) {
  const draft = useMaterialDraft(props);
  const { create, progress } = useCreateMaterial(props.onCreated);
  const [isIncomplete, setIsIncomplete] = React.useState(false);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const request = draft.request();
    setIsIncomplete(!request);
    if (request) create.mutate(request);
  };
  const failure = create.error ? materialErrorMessage(create.error) : undefined;
  const missing = isIncomplete ? 'Preencha os campos para salvar.' : undefined;
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="grid gap-4 px-4">
        <FormError message={failure ?? draft.problem ?? missing} />
        <SourceField kind={props.kind} draft={draft} />
        <label className="grid gap-1 text-label">
          Título
          <Input
            maxLength={MAX_TITLE_LENGTH}
            value={draft.title}
            onChange={(event) => draft.setTitle(event.target.value)}
          />
        </label>
        <Attachment {...props} draft={draft} />
        {create.isPending && props.kind === 'file' && <UploadProgress fraction={progress} />}
      </div>
      <SheetFooter className="sticky bottom-0 bg-popover">
        <SubmitButton pending={create.isPending} pendingLabel="Salvando…">
          {KINDS[props.kind].submit}
        </SubmitButton>
      </SheetFooter>
    </form>
  );
}

function SourceField({ kind, draft }: { kind: Material['kind']; draft: Draft }) {
  if (kind === 'link') {
    return (
      <label className="grid gap-1 text-label">
        Link
        <Input
          type="url"
          placeholder="https://"
          maxLength={MAX_URL_LENGTH}
          value={draft.url}
          onChange={(event) => draft.setUrl(event.target.value)}
        />
      </label>
    );
  }
  return (
    <label className="grid gap-1 text-label">
      Arquivo
      <Input
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        className="py-2.5"
        aria-invalid={Boolean(draft.problem)}
        onChange={(event) => draft.chooseFile(event.target.files?.[0])}
      />
    </label>
  );
}

function Attachment({ studentId, timeZone, draft }: AddMaterialProps & { draft: Draft }) {
  return (
    <>
      {!studentId && <StudentSelect value={draft.studentId} onChange={draft.chooseStudent} />}
      {draft.studentId && (
        <LessonSelect
          studentId={draft.studentId}
          timeZone={timeZone}
          value={draft.lessonId}
          onChange={draft.setLessonId}
        />
      )}
    </>
  );
}

function UploadProgress({ fraction }: { fraction: number }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="grid gap-1">
      <div
        role="progressbar"
        aria-label="Envio do arquivo"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-pill bg-tint"
      >
        <div
          className="h-full origin-left bg-blue transition-transform duration-150 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${fraction})` }}
        />
      </div>
      <p className="text-label text-muted-foreground">{percent}% enviado</p>
    </div>
  );
}
