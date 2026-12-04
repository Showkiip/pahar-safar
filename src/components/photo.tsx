import Image from "next/image";

export function Photo({
  src,
  alt,
  sizes,
  eager,
}: {
  src: string | undefined;
  alt: string;
  sizes: string;
  eager?: boolean;
}) {
  if (!src) return <div className="absolute inset-0 bg-gray-100" />;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      unoptimized={src.endsWith(".svg")}
      className="object-cover"
    />
  );
}
