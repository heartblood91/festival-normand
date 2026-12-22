/** Why the form was refused, next to its button and read out by screen readers. */
export const FormError = ({ message }: { message: string }) => (
  <div role="alert">
    {message && (
      <p className="text-foreground rounded-lg border border-red-400/50 px-3 py-2 text-sm">
        {message}
      </p>
    )}
  </div>
)
